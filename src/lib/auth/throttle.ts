const WINDOW_MS = 15 * 60 * 1000;
const MAX_FAILURES = 5;

// Per server instance. The scrypt cost and a long password carry the rest.
const failures = new Map<string, { count: number; resetAt: number }>();

export function clientKey(req: Request): string {
  return req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local";
}

/** Counts the attempt up front, so parallel guesses cannot slip past the limit. */
export function takeAttempt(key: string): number {
  const now = Date.now();
  for (const [k, v] of failures) if (v.resetAt <= now) failures.delete(k);
  const entry = failures.get(key) ?? { count: 0, resetAt: now + WINDOW_MS };
  if (entry.count >= MAX_FAILURES) return Math.ceil((entry.resetAt - now) / 1000);
  entry.count += 1;
  failures.set(key, entry);
  return 0;
}

export function clearAttempts(key: string): void {
  failures.delete(key);
}
