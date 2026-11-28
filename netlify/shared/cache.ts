/**
 * Generic in-memory TTL + LRU cache for AQI telemetry and GenAI action plans.
 */

interface CacheEntry<V> {
  expiresAt: number;
  value: V;
}

/** Thread-safe single-process TTL and LRU cache backed by insertion-ordered Map. */
export class TTLLRUCache<V> {
  private readonly maxSize: number;
  private readonly store = new Map<string, CacheEntry<V>>();

  constructor(maxSize = 200) {
    this.maxSize = Math.max(1, maxSize);
  }

  get(key: string): V | null {
    const entry = this.store.get(key);
    if (!entry) return null;
    if (Date.now() >= entry.expiresAt) {
      this.store.delete(key);
      return null;
    }
    this.store.delete(key);
    this.store.set(key, entry);
    return entry.value;
  }

  set(key: string, value: V, ttlMs: number): void {
    if (this.store.has(key)) this.store.delete(key);
    this.store.set(key, { expiresAt: Date.now() + Math.max(1, ttlMs), value });
    while (this.store.size > this.maxSize) {
      const oldestKey = this.store.keys().next().value;
      if (oldestKey !== undefined) this.store.delete(oldestKey);
    }
  }

  clear(): void {
    this.store.clear();
  }

  size(): number {
    return this.store.size;
  }
}
