type Entry<T> = {
  revision: string | null;
  expiresAt: number;
  pending: boolean;
  value: Promise<T>;
};

/** Cache read models only. A missing listener revision allows in-flight sharing only. */
export function createReadCache<T>(limit: number, ttlMs: number, now = Date.now) {
  const entries = new Map<string, Entry<T>>();
  return (key: string, revision: string | null, load: () => Promise<T>): Promise<T> => {
    const existing = entries.get(key);
    if (existing?.revision === revision && (existing.pending || existing.expiresAt > now())) {
      entries.delete(key);
      entries.set(key, existing);
      return existing.value;
    }
    const entry: Entry<T> = { revision, expiresAt: 0, pending: true, value: Promise.resolve().then(load) };
    entries.delete(key);
    entries.set(key, entry);
    if (entries.size > limit) {
      const oldest = entries.keys().next().value;
      if (oldest !== undefined) entries.delete(oldest);
    }
    void entry.value.then(() => {
      entry.pending = false;
      if (revision) entry.expiresAt = now() + ttlMs;
      else if (entries.get(key) === entry) entries.delete(key);
    }, () => {
      if (entries.get(key) === entry) entries.delete(key);
    });
    return entry.value;
  };
}
