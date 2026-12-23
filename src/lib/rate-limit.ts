import { AppError } from "./api-response";

interface RateLimitEntry {
  count: number;
  resetAt: number;
}

// Single-instance in-memory limiter suitable for MVP / local dev.
// Production serverless / multi-instance deployments should swap this for Redis / Upstash Ratelimit.
const store = new Map<string, RateLimitEntry>();
const MAX_STORE_SIZE = 10_000;

function evictIfNeeded(now: number) {
  if (store.size < MAX_STORE_SIZE) return;

  // First pass: remove expired entries
  for (const [key, entry] of store) {
    if (entry.resetAt <= now) {
      store.delete(key);
    }
  }

  // Hard cap: if flooded with fresh unique keys, evict oldest inserted entries (Map preserves insertion order)
  while (store.size >= MAX_STORE_SIZE) {
    const oldestKey = store.keys().next().value;
    if (oldestKey === undefined) break;
    store.delete(oldestKey);
  }
}

export function enforceRateLimit(
  key: string,
  limit: number,
  windowMs: number,
): void {
  const now = Date.now();
  evictIfNeeded(now);

  const existing = store.get(key);
  if (!existing || existing.resetAt <= now) {
    // Re-insert so Map order stays approximately LRU/FIFO by window start
    if (existing) store.delete(key);
    store.set(key, { count: 1, resetAt: now + windowMs });
    return;
  }

  if (existing.count >= limit) {
    throw new AppError(
      429,
      "Too many requests. Please wait a moment and try again.",
      "RATE_LIMITED",
    );
  }

  existing.count += 1;
}

export function getClientIp(request: Request): string {
  // Prefer platform-set non-spoofable headers before falling back to x-forwarded-for
  const vercelIp = request.headers.get("x-vercel-forwarded-for");
  if (vercelIp) {
    const first = vercelIp.split(",")[0]?.trim();
    if (first) return first;
  }

  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;

  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const parts = forwarded.split(",").map((part) => part.trim()).filter(Boolean);
    const rightmost = parts[parts.length - 1];
    if (rightmost) return rightmost;
  }

  return "local";
}
