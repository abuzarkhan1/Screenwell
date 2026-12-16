export interface RateLimiter {
  check(key: string, now?: number): boolean
  reset(key?: string): void
}

/** Fixed-window in-memory limiter for the single-process API. */
export function createRateLimiter(limit: number, windowMs: number): RateLimiter {
  const hits = new Map<string, number[]>()
  return {
    check(key, now = Date.now()) {
      const cutoff = now - windowMs
      const recent = (hits.get(key) ?? []).filter((stamp) => stamp > cutoff)
      if (recent.length >= limit) {
        hits.set(key, recent)
        return false
      }
      recent.push(now)
      hits.set(key, recent)
      return true
    },
    reset(key) {
      if (key === undefined) hits.clear()
      else hits.delete(key)
    },
  }
}
