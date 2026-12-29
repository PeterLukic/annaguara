type RateLimitEntry = {
  count: number;
  resetAt: number;
};

const attempts = new Map<string, RateLimitEntry>();
let nextCleanupAt = 0;

export function checkRateLimit(
  key: string,
  options: {limit: number; windowMs: number},
): {allowed: boolean; retryAfterSeconds: number} {
  const now = Date.now();
  if (now >= nextCleanupAt) {
    for (const [entryKey, entry] of attempts) {
      if (entry.resetAt <= now) attempts.delete(entryKey);
    }
    nextCleanupAt = now + options.windowMs;
  }
  const current = attempts.get(key);

  if (!current || current.resetAt <= now) {
    attempts.set(key, {count: 1, resetAt: now + options.windowMs});
    return {allowed: true, retryAfterSeconds: 0};
  }

  if (current.count >= options.limit) {
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Math.ceil((current.resetAt - now) / 1000)),
    };
  }

  current.count += 1;
  return {allowed: true, retryAfterSeconds: 0};
}
