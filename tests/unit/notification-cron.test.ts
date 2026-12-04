import test from "node:test";
import assert from "node:assert/strict";
import { build } from "esbuild";
import { createRequire } from "node:module";

test("notification runs record and alert on partial failures with aggregate counts", async () => {
  const writes: Array<Record<string, unknown>> = [];
  const alerts: Array<Record<string, unknown>> = [];
  const fixture = {
    "@prisma/client": { CronJobStatus: { RUNNING: "RUNNING", SUCCESS: "SUCCESS" } },
    "@/lib/prisma": { prisma: { cronJobRun: {
      create: async () => ({ id: "run-1" }),
      update: async ({ data }: { data: Record<string, unknown> }) => { writes.push(data); },
    } } },
    "@/lib/ledger": { queueDuePaymentNotifications: async () => ({ queued: 1 }) },
    "@/lib/leases/signing": { processLeaseSigningLifecycle: async () => ({ remindersQueued: 1 }) },
    "@/lib/notifications/dispatch": { dispatchQueuedNotifications: async () => ({ processed: 3, sent: 2, failed: 1 }) },
    "@/lib/mobile/push": { dispatchNativePush: async () => ({ accepted: 2, failed: 2 }) },
    "@/lib/sales/demo-communications": { dispatchDemoCommunications: async () => ({ sent: 1, failed: 1, skipped: 1 }) },
    "@/lib/security/alerts": { sendSecurityAlert: async (alert: Record<string, unknown>) => { alerts.push(alert); } },
  };
  const bundle = await build({ entryPoints: ["apps/web/src/lib/cron/jobs.ts"], bundle: true, platform: "node",
    format: "cjs", write: false, tsconfig: "apps/web/tsconfig.json",
    external: ["server-only", ...Object.keys(fixture), "@/lib/data-retention/report", "@/lib/accounting/owner-statement-delivery",
      "@/lib/errors/client-safe-error", "@/lib/errors/server-error-log"],
  });
  const module = { exports: {} as { runNotificationCron: () => Promise<{ sent: number }> } };
  const load = (id: keyof typeof fixture) => fixture[id] ?? {};
  new Function("require", "module", "exports", bundle.outputFiles[0].text)(load, module, module.exports);

  assert.equal((await module.exports.runNotificationCron()).sent, 2);
  assert.equal(writes.length, 1);
  const { status, processedCount, successCount, failedCount } = writes[0];
  assert.deepEqual({ status, processedCount, successCount, failedCount }, { status: "SUCCESS", processedCount: 10, successCount: 5, failedCount: 4 });
  assert.equal(alerts.length, 1);
  assert.equal(alerts[0].event, "CRON_JOB_ITEM_FAILURES");
  assert.equal(alerts[0].entityId, "run-1");
  assert.deepEqual(alerts[0].metadata, { endpoint: "/api/cron/notifications", triggerSource: "cron", failedCount: 4 });
});

test("scheduled notification dispatch rejects missing/wrong secrets before invoking delivery", async () => {
  let runs = 0;
  (globalThis as typeof globalThis & { cronFixture?: object }).cronFixture = { run: async () => { runs++; return { sent: 0 }; } };
  const result = await build({ entryPoints: ["apps/web/src/app/api/cron/notifications/route.ts"], bundle: true, platform: "node", format: "cjs", write: false, plugins: [{ name: "cron-fixture", setup(builder) {
    builder.onResolve({ filter: /^@\/lib\/cron\/jobs$/ }, () => ({ path: "jobs", namespace: "fixture" }));
    builder.onLoad({ filter: /.*/, namespace: "fixture" }, () => ({ contents: "export const runNotificationCron=globalThis.cronFixture.run;" }));
  } }] });
  const module = { exports: {} as { GET: (request: Request) => Promise<Response> } };
  new Function("require", "module", "exports", result.outputFiles[0].text)(createRequire(import.meta.url), module, module.exports);
  const original = process.env.CRON_SECRET;
  try {
    delete process.env.CRON_SECRET;
    assert.equal((await module.exports.GET(new Request("https://example.invalid"))).status, 401);
    process.env.CRON_SECRET = "test-cron-key";
    assert.equal((await module.exports.GET(new Request("https://example.invalid", { headers: { Authorization: "Bearer wrong" } }))).status, 401);
    assert.equal(runs, 0);
    const accepted = await module.exports.GET(new Request("https://example.invalid", { headers: { Authorization: "Bearer test-cron-key" } }));
    assert.equal(accepted.status, 200); assert.equal(runs, 1); assert.equal(accepted.headers.get("cache-control"), "no-store");
  } finally {
    if (original === undefined) delete process.env.CRON_SECRET; else process.env.CRON_SECRET = original;
    delete (globalThis as typeof globalThis & { cronFixture?: object }).cronFixture;
  }
});
