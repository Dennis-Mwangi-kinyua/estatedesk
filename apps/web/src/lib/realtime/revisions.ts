import { createHmac, randomBytes } from "node:crypto";

/** An opaque checkpoint is valid only for this listener epoch and these scopes. */
export function createScopeRevisions(limit = 4096) {
  let secret = randomBytes(32);
  let sequence = 0;
  const versions = new Map<string, number>();

  function version(scope: string) {
    const value = versions.get(scope) ?? ++sequence;
    versions.delete(scope);
    versions.set(scope, value);
    if (versions.size > limit) {
      const oldest = versions.keys().next().value;
      if (oldest !== undefined) versions.delete(oldest);
    }
    return value;
  }

  return {
    reset() {
      secret = randomBytes(32);
      sequence = 0;
      versions.clear();
    },
    change(scope: string) {
      // An unwatched scope has no checkpoint or cached read to invalidate.
      if (versions.has(scope)) versions.set(scope, ++sequence);
    },
    checkpoint(scopes: readonly string[]) {
      const hash = createHmac("sha256", secret);
      hash.update(JSON.stringify(scopes.map(scope => [scope, version(scope)])));
      return hash.digest("base64url");
    },
  };
}
