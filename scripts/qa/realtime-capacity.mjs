import { readFile, writeFile } from "node:fs/promises";
import { Client } from "pg";
import { randomUUID } from "node:crypto";
import { setTimeout as sleep } from "node:timers/promises";

const origin = new URL(process.env.CAPACITY_BASE_URL ?? "http://127.0.0.1:3158");
const alternate = process.env.CAPACITY_SECOND_BASE_URL ? new URL(process.env.CAPACITY_SECOND_BASE_URL) : null;
const database = new URL(process.env.TEST_DATABASE_URL ?? "");
if (!["127.0.0.1", "localhost"].includes(origin.hostname)
  || (alternate && !["127.0.0.1", "localhost"].includes(alternate.hostname))
  || !["127.0.0.1", "localhost", "[::1]"].includes(database.hostname)
  || !/test/i.test(database.pathname)) throw new Error("Realtime capacity requires an isolated local app and database.");
const count = Number(process.env.CAPACITY_REALTIME_USERS ?? 1000);
const fixture = JSON.parse(await readFile(process.env.LOAD_SESSIONS_FILE, "utf8"));
if (!Number.isInteger(count) || count < 1 || count > fixture.length) throw new Error("Insufficient realtime session fixtures.");
const sessions = fixture.slice(0, count);
const abort = new AbortController();
const deadline = setTimeout(() => abort.abort(), 45000);
const readers = [];
const streamTasks = [];
const received = new Set();
const checkpoints = new Map();
const deliveryMs = [];
let before;
let after;
let idleBefore;
let idleAfter;
let crossInstance;
let writeStarted;
let burstWrites = 0;
let modeledRefreshes = 0;
const refreshToday = process.env.CAPACITY_REALTIME_REFRESH_TODAY === "true";
let current = 0;
let peak = 0;
let ready = 0;
let failed = 0;
let next = 0;
let phase = "connecting";
const client = new Client({ connectionString: database.href });
let orgId;
let expected = new Set();
async function statistics() {
  const { rows: [databaseStats] } = await client.query(`
    SELECT numbackends::text, xact_commit::text, tup_returned::text, tup_updated::text
    FROM pg_stat_database WHERE datname = current_database()
  `);
  const { rows: [extension] } = await client.query("SELECT to_regclass('pg_stat_statements') AS stats");
  if (!extension.stats) return databaseStats;
  const { rows: [queryStats] } = await client.query(`
    SELECT coalesce(sum(calls), 0)::text AS statements
    FROM pg_stat_statements WHERE dbid = (SELECT oid FROM pg_database WHERE datname = current_database())
  `);
  return { ...databaseStats, ...queryStats };
}

function startStreams() {
  return Array.from({ length: 20 }, async () => {
    while (next < sessions.length) {
      const index = next++;
      let markReady;
      let markFailure;
      const becameReady = new Promise((resolve, reject) => { markReady = resolve; markFailure = reject; });
      const task = (async () => {
        let opened = false;
        try {
          const response = await fetch(new URL("/api/realtime", origin), { headers: { cookie: sessions[index].cookieHeader, accept: "text/event-stream" }, signal: abort.signal });
          if (!response.ok || !response.body) throw new Error("Stream rejected");
          const reader = response.body.getReader(); readers.push(reader);
          const decoder = new TextDecoder();
          let buffer = "";
          while (true) {
            const chunk = await reader.read();
            if (chunk.done) break;
            buffer += decoder.decode(chunk.value, { stream: true });
            let boundary;
            while ((boundary = buffer.indexOf("\n\n")) >= 0) {
              const event = buffer.slice(0, boundary); buffer = buffer.slice(boundary + 2);
              if (event.startsWith("event: ready") && !opened) {
                opened = true; ready++; current++; peak = Math.max(peak, current); markReady();
              }
              const checkpoint = /^id: (.+)$/m.exec(event)?.[1];
              if (checkpoint) checkpoints.set(sessions[index].userId, checkpoint);
              if (event.startsWith("event: change") && phase === "mutating") {
                if (!received.has(sessions[index].userId)) deliveryMs.push(Math.round(performance.now() - writeStarted));
                received.add(sessions[index].userId);
              }
            }
          }
          if (phase !== "closing") throw new Error("Stream closed prematurely");
        } catch {
          if (phase !== "closing") failed++;
          markFailure(new Error("Realtime connection failed"));
        } finally { if (opened) current--; }
      })();
      streamTasks.push(task);
      try { await becameReady; } catch { /* Counted without printing credentials. */ }
    }
  });
}

async function checkAlternate(session) {
  const cursor = checkpoints.get(session.userId);
  if (!cursor) return "missing-checkpoint";
  const endpoint = new URL("/api/realtime", alternate);
  endpoint.searchParams.set("resume", cursor);
  const result = await fetch(endpoint, { headers: { cookie: session.cookieHeader, accept: "text/event-stream" }, signal: abort.signal });
  if (!result.ok || !result.body) return `http-${result.status}`;
  const reader = result.body.getReader();
  try {
    let buffer = "";
    const decoder = new TextDecoder();
    while (!buffer.includes("\n\n")) {
      const chunk = await reader.read();
      if (chunk.done) break;
      buffer += decoder.decode(chunk.value, { stream: true });
    }
    return /^event: (\w+)/m.exec(buffer)?.[1] ?? "missing-event";
  } finally { await reader.cancel(); }
}

try {
  await client.connect();
  before = await statistics();
  await Promise.all(startStreams());
  const idleMs = Number(process.env.CAPACITY_REALTIME_IDLE_MS ?? 0);
  if (!Number.isInteger(idleMs) || idleMs < 0 || idleMs > 20_000) throw new Error("CAPACITY_REALTIME_IDLE_MS must be 0–20000.");
  if (idleMs) {
    idleBefore = await statistics();
    await sleep(idleMs);
    idleAfter = await statistics();
  }
  const member = await client.query('SELECT "orgId" FROM "Membership" WHERE "userId" = $1 LIMIT 1', [sessions[0].userId]);
  orgId = member.rows[0]?.orgId;
  const members = await client.query('SELECT "userId" FROM "Membership" WHERE "orgId" = $1', [orgId]);
  const ids = new Set(sessions.map(session => session.userId));
  expected = new Set(members.rows.map(row => row.userId).filter(id => ids.has(id)));
  phase = "mutating";
  const writes = Number(process.env.CAPACITY_REALTIME_WRITES ?? 1);
  if (!Number.isInteger(writes) || writes < 1 || writes > 100) throw new Error("CAPACITY_REALTIME_WRITES must be 1–100.");
  writeStarted = performance.now();
  for (let index = 0; index < writes; index++) {
    const result = await client.query('UPDATE "Unit" SET notes = $1 WHERE id = (SELECT id FROM "Unit" WHERE "propertyId" IN (SELECT id FROM "Property" WHERE "orgId" = $2) LIMIT 1)', [`Fictional realtime probe ${randomUUID()}`, orgId]);
    burstWrites += result.rowCount ?? 0;
  }
  for (let i = 0; i < 50 && received.size < expected.size; i++) await sleep(100);
  await sleep(500);
  if (alternate) crossInstance = await checkAlternate(sessions[0]);
  if (refreshToday) {
    // Model one authorized refresh per affected foreground client after the burst.
    for (let start = 0; start < sessions.length; start += 20) {
      await Promise.all(sessions.slice(start, start + 20).filter(session => received.has(session.userId)).map(async session => {
        const response = await fetch(new URL("/api/mobile/today", origin), {
          headers: { cookie: session.cookieHeader, "X-EstateDesk-Client": "native" }, signal: abort.signal,
        });
        if (response.ok) modeledRefreshes++;
        await response.body?.cancel();
      }));
    }
  }
  await sleep(1100);
  after = await statistics();
} finally {
  phase = "closing"; clearTimeout(deadline); abort.abort();
  await Promise.allSettled(readers.map(reader => reader.cancel()));
  await Promise.allSettled(streamTasks);
  await client.end();
  const foreignEvents = [...received].filter(id => !expected.has(id)).length;
  const delivered = [...expected].filter(id => received.has(id)).length;
  const passed = ready === count && peak === count && failed === 0 && expected.size > 0
    && delivered === expected.size && foreignEvents === 0 && burstWrites > 0
    && (!refreshToday || modeledRefreshes === delivered) && (!alternate || crossInstance === "resumed");
  const sorted = deliveryMs.sort((a, b) => a - b);
  const delta = (start, end) => start && end ? Object.fromEntries(Object.entries(end)
    .filter(([key]) => key in start && key !== "numbackends")
    .map(([key, value]) => [key, Number(value) - Number(start[key])])) : null;
  const report = {
    environment: "Isolated local application and database",
    requested: count, ready, peakSimultaneousStreams: peak, failed, expectedRecipients: expected.size,
    delivered, foreignEvents, burstWrites, modeledRefreshes, crossInstance,
    writeStartToSignalP95Ms: sorted.length ? sorted[Math.ceil(sorted.length * 0.95) - 1] : null,
    observedDatabaseConnections: Math.max(...[before, idleBefore, idleAfter, after].filter(Boolean).map(snapshot => Number(snapshot.numbackends) || 0)),
    idleDatabaseDelta: delta(idleBefore, idleAfter),
    databaseDelta: delta(before, after),
    passed,
  };
  console.log(JSON.stringify(report));
  if (process.env.CAPACITY_REALTIME_REPORT) await writeFile(process.env.CAPACITY_REALTIME_REPORT, JSON.stringify(report, null, 2));
  if (!passed) process.exitCode = 1;
}
