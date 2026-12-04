import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { build } from "esbuild";

test("shared read keys isolate organizations and committed revisions across app instances", async () => {
  const valueStore = new Map<string, string>();
  const state = { revision: "first", valueStore };
  const bundle = await build({
    entryPoints: ["apps/web/src/lib/realtime/shared-read.ts"],
    bundle: true, write: false, format: "cjs", platform: "node",
    define: { "process.env.REALTIME_SHARED_READ_CACHE": '"true"' },
    plugins: [{
      name: "shared-cache-fixture",
      setup(builder) {
        builder.onResolve({ filter: /^server-only$|^next\/cache$|^\.\/shared-revision$/ }, args => ({ path: args.path, namespace: "fixture" }));
        builder.onLoad({ filter: /.*/, namespace: "fixture" }, args => ({
          loader: "js",
          contents: args.path === "server-only" ? "" : args.path === "./shared-revision"
            ? "export const sharedWorkspaceRevision = async () => state.revision;"
            : `export function unstable_cache(load, parts) { return async () => {
                const key = JSON.stringify(parts);
                if (!state.valueStore.has(key)) state.valueStore.set(key, await load());
                return state.valueStore.get(key);
              }; }`,
        }));
      },
    }],
  });
  function isolatedInstance() {
    const module = { exports: {} as typeof import("../../apps/web/src/lib/realtime/shared-read") };
    new Function("module", "exports", "state", "require", bundle.outputFiles[0].text)(
      module, module.exports, state, createRequire(import.meta.url),
    );
    return module.exports.getSharedWorkspaceRead;
  }
  const appA = isolatedInstance();
  const appB = isolatedInstance();
  let calls = 0;
  const load = async () => ({ count: ++calls, since: new Date("2026-12-04T12:00:00Z") });
  const a = await appA("queue", "org-a", ["org:org-a"], 60, load);
  assert.deepEqual(await appB("queue", "org-a", ["org:org-a"], 60, load), a);
  assert.equal(calls, 1);
  assert.equal((await appB("queue", "org-b", ["org:org-b"], 60, load)).count, 2);
  state.revision = "next";
  assert.equal((await appB("queue", "org-a", ["org:org-a"], 60, load)).count, 3);
});
