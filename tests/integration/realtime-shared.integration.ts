import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { Client } from "pg";
import { configureTestDatabase } from "./database-safety";

const url = configureTestDatabase();
const execute = promisify(execFile);
const program = `
  const { workspaceEventStream } = await import("./apps/web/src/lib/realtime/stream.ts");
  const { orgId, resume, count } = JSON.parse(process.env.REALTIME_QA_INPUT);
  const endpoint = new URL("http://localhost/api/realtime?topics=inventory,leasing,work");
  if (resume) endpoint.searchParams.set("resume", resume);
  const frames = await Promise.all(Array.from({ length: count }, async (_, index) => {
    const response = await workspaceEventStream(new Request(endpoint), {
      userId: "fixture-" + index, activeOrgId: orgId, platformRole: "USER",
    });
    if (!response.body) throw Error("No stream");
    const reader = response.body.getReader();
    try {
      const frame = new TextDecoder().decode((await reader.read()).value);
      return { event: /^event: (\\w+)/m.exec(frame)?.[1], id: /^id: (.+)$/m.exec(frame)?.[1] };
    } finally { await reader.cancel(); }
  }));
  process.stdout.write(JSON.stringify(frames), () => process.exit(0));
`;

test("separate app processes share checkpoints and skip unrelated writes", { skip: !url, timeout: 60_000 }, async t => {
  const db = new Client({ connectionString: url });
  const orgId = randomUUID();
  const signalScope = `org:${orgId}`;
  async function open(resume?: string, count = 1) {
    const { stdout } = await execute(process.execPath, [
      "--conditions=react-server", "--import", "tsx", "--input-type=module", "-e", program,
    ], {
      timeout: 20_000,
      env: {
        ...process.env, DATABASE_URL: url, DIRECT_URL: url, REALTIME_DATABASE_URL: url,
        REALTIME_SHARED_REVISIONS: "true", AUTH_SECRET: "test-only-cross-process-signing-secret",
        REALTIME_QA_INPUT: JSON.stringify({ orgId, resume, count }),
      },
    });
    return JSON.parse(stdout) as Array<{ event: string; id: string }>;
  }

  async function revisionQueries() {
    const { rows } = await db.query('SELECT to_regclass($1) AS stat', ['pg_stat_statements']);
    if (!rows[0].stat) return null;
    const result = await db.query<{ calls: string }>(`
      SELECT coalesce(sum(calls),0)::text AS calls FROM pg_stat_statements
      WHERE dbid = (SELECT oid FROM pg_database WHERE datname = current_database())
        AND query LIKE '%FROM "WorkspaceRevision"%' AND query LIKE '%string_agg%'
        AND query NOT LIKE '%pg_stat_statements%'
    `);
    return Number(result.rows[0].calls);
  }

  try {
    await db.connect();
    const before = await revisionQueries();
    const initial = await open(undefined, 20);
    assert.equal(initial.length, 20);
    const [first] = initial;
    assert.match(first.id, /^[A-Za-z0-9_-]{43}$/);
    assert.ok(initial.every(frame => frame.event === "ready" && /^[A-Za-z0-9_-]{43}$/.test(frame.id)));
    assert.equal(new Set(initial.map(frame => frame.id)).size, 20);
    assert.equal(first.event, "ready");
    const after = await revisionQueries();
    if (before !== null && after !== null) {
      const queries = after - before;
      t.diagnostic(`20 simultaneous streams used ${queries} shared revision lookup(s)`);
      assert.ok(queries >= 1 && queries <= 4);
    }
    await db.query('SELECT estatedesk_publish_revision($1, $2)', [signalScope, 'Payment']);
    const [resumed] = await open(first.id);
    assert.equal(resumed.event, "resumed");
    assert.equal(resumed.id, first.id);
    await db.query('SELECT estatedesk_publish_revision($1, $2)', [signalScope, 'Unit']);
    const [changed] = await open(first.id);
    assert.equal(changed.event, "ready");
    assert.notEqual(changed.id, first.id);
  } finally {
    await db.query('DELETE FROM "WorkspaceRevision" WHERE scope = $1', [signalScope]).catch(() => {});
    await db.end();
  }
});
