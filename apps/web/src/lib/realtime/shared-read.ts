import "server-only";
import { unstable_cache } from "next/cache";
import { deserialize, serialize } from "node:v8";
import { sharedWorkspaceRevision } from "./shared-revision";

/** Only authorized aggregate/read-model loaders should use the shared data cache. */
export async function getSharedWorkspaceRead<T>(
  model: string,
  key: string,
  scopes: readonly string[],
  seconds: number,
  load: () => Promise<T>,
) {
  if (process.env.REALTIME_SHARED_READ_CACHE !== "true") return load();
  const revision = await sharedWorkspaceRevision(scopes);
  if (!revision) return load();
  const read = unstable_cache(
    async () => serialize(await load()).toString("base64"),
    ["realtime-read-v1", model, key, revision, String(Math.floor(Date.now() / (seconds * 1000)))],
    { revalidate: seconds },
  );
  return deserialize(Buffer.from(await read(), "base64")) as T;
}
