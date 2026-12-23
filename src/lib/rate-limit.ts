import { AppError } from "./api-response";

interface RateLimitEntry {
  count: number;
  resetAt: number;
}

// Single-instance sliding-window limiter suitable for MVP / assessment.
// Production multi-instance deployments should swap this for Redis / Upstash Ratelimit.
const store = new Map<string, RateLimitEntry>();
const MAX_STORE_SIZE = 10_000;

function cleanup(now: number) {
  if (store.size < MAX_STORE_SIZE) return;
  for (const [key, entry] of store) {
    if (entry.resetAt <= now) {
      store.delete(key);
    }
  }
}

export function enforceRateLimit(
  key: string,
  limit: number,
  windowMs: number,
): void {
  const now = Date.now();
  cleanup(now);

  const existing = store.get(key);
  if (!existing || existing.resetAt <= now) {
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
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  return request.headers.get("x-real-ip") ?? "local";
}
