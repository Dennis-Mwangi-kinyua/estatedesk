import test from "node:test";
import assert from "node:assert/strict";
import { createReadCache } from "../../apps/web/src/lib/realtime/read-cache";
import { createScopeRevisions } from "../../apps/web/src/lib/realtime/revisions";

test("a checkpoint changes only for its scope and expires when listener history is lost", () => {
  const changes = createScopeRevisions(2);
  const keys = ["user:a", "org:one"];
  const original = changes.checkpoint(keys);
  changes.change("org:other");
  assert.equal(changes.checkpoint(keys), original);
  changes.change("org:one");
  const changed = changes.checkpoint(keys);
  assert.notEqual(changed, original);
  for (let index = 0; index < 100; index++) changes.change(`org:unwatched-${index}`);
  assert.equal(changes.checkpoint(keys), changed);
  const other = changes.checkpoint(["user:b"]);
  assert.notEqual(other, changed);
  assert.notEqual(changes.checkpoint(keys), changed);
  const afterEviction = changes.checkpoint(keys);
  changes.reset();
  assert.notEqual(changes.checkpoint(keys), afterEviction);
});

test("scoped reads share one database call until a revision or expiry changes", async () => {
  let time = 0;
  const read = createReadCache<number>(2, 100, () => time);
  let reads = 0;
  const load = async () => ++reads;
  assert.deepEqual(await Promise.all(Array.from({ length: 20 }, () => read("org-a", "first", load))), Array(20).fill(1));
  assert.equal(await read("org-b", "first", load), 2);
  assert.equal(await read("org-a", "second", load), 3);
  assert.equal(await read("org-a", "second", load), 3);
  time = 101;
  assert.equal(await read("org-a", "second", load), 4);
  assert.equal(await read("org-c", "second", load), 5);
  assert.equal(await read("org-b", "first", load), 6);
});

test("an unhealthy listener coalesces concurrent calls without retaining a stale result", async () => {
  const read = createReadCache<number>(2, 100);
  let calls = 0;
  const load = async () => ++calls;
  await assert.rejects(read("org-a", "old", async () => { throw new Error("database unavailable"); }));
  assert.equal(await read("org-a", "old", load), 1);
  assert.deepEqual(await Promise.all([read("org-a", null, load), read("org-a", null, load)]), [2, 2]);
  assert.equal(await read("org-a", null, load), 3);
});

test("a late read cannot replace the cache for a newer version", async () => {
  const read = createReadCache<string>(2, 100);
  let complete!: (data: string) => void;
  const pending = read("org-a", "old", () => new Promise(resolve => { complete = resolve; }));
  assert.equal(await read("org-a", "new", async () => "fresh"), "fresh");
  complete("old");
  assert.equal(await pending, "old");
  assert.equal(await read("org-a", "new", async () => "unexpected reload"), "fresh");
});
