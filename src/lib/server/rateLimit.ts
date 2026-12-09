import 'server-only';

/**
 * Small fixed-window rate limiter kept in memory.
 *
 * On Vercel each function instance has its own memory, so the limit applies per
 * instance rather than globally. It still stops a single client from hammering
 * the Gemini quota through one warm instance. For a strict global limit, move
 * this counter to a shared store (Upstash Redis, Vercel KV, Firestore…).
 */

interface Window {
  count: number;
  resetAt: number;
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

export function createRateLimiter(limit: number, windowMs: number, now: () => number = Date.now) {
  const windows = new Map<string, Window>();

  return function check(key: string): RateLimitResult {
    const current = now();

    // Drop expired entries so the map cannot grow without bound.
    if (windows.size > 10_000) {
      for (const [k, w] of windows) {
        if (w.resetAt <= current) windows.delete(k);
      }
    }

    let entry = windows.get(key);
    if (!entry || entry.resetAt <= current) {
      entry = { count: 0, resetAt: current + windowMs };
      windows.set(key, entry);
    }

    if (entry.count >= limit) {
      return {
        allowed: false,
        remaining: 0,
        retryAfterSeconds: Math.max(1, Math.ceil((entry.resetAt - current) / 1000)),
      };
    }

    entry.count += 1;
    return {
      allowed: true,
      remaining: limit - entry.count,
      retryAfterSeconds: 0,
    };
  };
}
