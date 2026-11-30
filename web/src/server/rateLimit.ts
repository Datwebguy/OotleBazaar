/**
 * Fixed-window rate limiter (in-memory, per process). Suitable for a single-instance MVP;
 * a multi-instance deployment should move this to Postgres or Redis.
 */
const windows = new Map<string, { count: number; reset: number }>();

export function rateLimit(key: string, limit: number, windowMs: number) {
  const now = Date.now();
  const w = windows.get(key);
  if (!w || w.reset <= now) {
    windows.set(key, { count: 1, reset: now + windowMs });
    if (windows.size > 50_000) for (const [k, v] of windows) if (v.reset <= now) windows.delete(k);
    return { ok: true, retryAfter: 0 };
  }
  w.count += 1;
  return w.count > limit ? { ok: false, retryAfter: Math.ceil((w.reset - now) / 1000) } : { ok: true, retryAfter: 0 };
}
