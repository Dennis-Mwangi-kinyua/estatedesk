import "server-only";
import { createHmac } from "node:crypto";
import { liveListener } from "@/lib/realtime/listener";
import { createReadCache } from "./read-cache";
import { liveRevisionKeys } from "./scope";
import { prisma } from "@/lib/prisma";
import type { WorkspaceTopic } from "@estatedesk/contracts/workspace-topics";

type Lookup = { keys: readonly string[]; topics: readonly WorkspaceTopic[]; resolve: (value: string | null) => void };
let batch: Lookup[] = [];
let timer: ReturnType<typeof setTimeout> | undefined;
const readRevision = createReadCache<string | null>(4096, 180_000);

async function flush(secret: string) {
  const pending = batch;
  batch = [];
  timer = undefined;
  try {
    const scopes = [...new Set(pending.flatMap(entry => entry.keys))];
    const rows = await prisma.$queryRaw<Array<{ scope: string; topic: string; revision: string }>>`
      SELECT scope, topic, md5(string_agg(revision::text, '|' ORDER BY shard)) AS revision
      FROM "WorkspaceRevision"
      WHERE scope = ANY(${scopes}::text[])
      GROUP BY scope, topic
      ORDER BY scope, topic
    `;
    const byScope = new Map<string, typeof rows>();
    for (const row of rows) {
      const entries = byScope.get(row.scope);
      if (entries) entries.push(row);
      else byScope.set(row.scope, [row]);
    }
    for (const { keys, topics, resolve } of pending) {
      const relevant = keys.flatMap(key => byScope.get(key) ?? [])
        .filter(row => !topics.length || row.topic === "general" || topics.some(topic => topic === row.topic));
      const checkpoint = createHmac("sha256", secret)
        .update(JSON.stringify(["workspace-v2", keys, topics, relevant]))
        .digest("base64url");
      resolve(checkpoint);
    }
  } catch {
    for (const entry of pending) entry.resolve(null);
  }
}

export function sharedWorkspaceRevision(keys: readonly string[], topics: readonly WorkspaceTopic[] = []) {
  const secret = process.env.AUTH_SECRET;
  if (process.env.REALTIME_SHARED_REVISIONS !== "true" || !secret) return Promise.resolve(null);
  const localRevision = liveListener.checkpoint(liveRevisionKeys(keys, topics));
  return readRevision(JSON.stringify([keys, topics]), localRevision, () =>
    new Promise<string | null>(resolve => {
      batch.push({ keys, topics, resolve });
      if (!timer) timer = setTimeout(() => void flush(secret), 10);
    }),
  );
}
