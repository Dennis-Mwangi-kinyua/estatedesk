const { test } = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { runInNewContext } = require("node:vm");
const { setImmediate } = require("node:timers/promises");

test("desktop alerts use the signed-in inbox and reset on organization changes", async () => {
  const module = { exports: {} };
  let tick;
  runInNewContext(readFileSync(require.resolve("../notifications.cjs"), "utf8"), {
    module, require: () => require("../policy.cjs"), URL, AbortSignal,
    setInterval(callback) { tick = callback; return { unref() {} }; },
    clearInterval() {},
  });
  const requests = [];
  const presented = [];
  const opened = [];
  const origin = "https://estatedesk.co.ke";
  let inbox = { scope: "user:org", cursor: "first", links: ["/dashboard/org/issues/old"] };
  const setAlerts = module.exports.installDesktopNotifications({
    origin,
    Notification: class {
      constructor(options) { this.options = options; }
      on(_event, click) { this.click = click; }
      show() { presented.push(this); }
      close() {}
    },
    session: { fetch: async (url, options) => {
      requests.push({ url, options });
      return { ok: true, json: async () => inbox };
    } },
    openWorkspace: url => opened.push(url),
  });
  setAlerts(true);
  await setImmediate();
  assert.equal(requests[0].options.credentials, "include");
  assert.deepEqual(presented, []);

  inbox = { scope: "user:org", cursor: "second", links: ["/dashboard/org/issues/assigned"] };
  tick();
  await setImmediate();
  assert.equal(new URL(requests[1].url).searchParams.get("after"), "first");
  assert.equal(presented[0].options.body, "You have a new notification.");
  presented[0].click();
  assert.deepEqual(opened, [`${origin}/dashboard/org/issues/assigned`]);

  inbox = { scope: "user:other-org", cursor: "third", links: ["/dashboard/org/issues/other"] };
  tick();
  await setImmediate();
  assert.equal(presented.length, 1);
  presented[0].click();
  assert.equal(opened.length, 1);
  setAlerts(false);
  presented[0].click();
  assert.equal(opened.length, 1);
});
