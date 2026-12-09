const MAX_CACHED_READS = 32;

export function createRequestCoalescer() {
  const pending = new Map<string, Promise<unknown>>();
  const cached = new Map<string, { value: unknown; expiresAt: number }>();
  return {
    clear() {
      pending.clear();
      cached.clear();
    },
    run(key: string, read: () => Promise<unknown>, cacheForMs = 0): Promise<unknown> {
      const existing = pending.get(key);
      if (existing) return existing;
      const now = Date.now();
      for (const [cachedKey, entry] of cached) {
        if (entry.expiresAt <= now) cached.delete(cachedKey);
      }
      const entry = cached.get(key);
      if (cacheForMs > 0 && entry) return Promise.resolve(entry.value);

      const result = Promise.resolve().then(read).then(value => {
        // Invalidation also prevents older requests from repopulating the cache.
        if (cacheForMs > 0 && pending.get(key) === result) {
          if (cached.size >= MAX_CACHED_READS) {
            const oldest = cached.keys().next().value;
            if (oldest !== undefined) cached.delete(oldest);
          }
          cached.set(key, { value, expiresAt: Date.now() + cacheForMs });
        }
        return value;
      }).finally(() => {
        if (pending.get(key) === result) pending.delete(key);
      });
      pending.set(key, result);
      return result;
    },
  };
}
