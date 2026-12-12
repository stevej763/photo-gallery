// In-memory sliding-window limiter for failed attempts. Per process: fine for a single admin instance.
// No Next imports, so node --test can run it.

export const WINDOW_MS = 15 * 60 * 1000;

const failures = new Map<string, number[]>();

function recent(key: string, now: number) {
  const kept = (failures.get(key) ?? []).filter((time) => now - time < WINDOW_MS);
  if (kept.length === 0) failures.delete(key);
  else failures.set(key, kept);
  return kept;
}

export function isRateLimited(key: string, max: number, now = Date.now()) {
  return recent(key, now).length >= max;
}

export function recordFailure(key: string, now = Date.now()) {
  failures.set(key, [...recent(key, now), now]);
}

export function clearFailures(key: string) {
  failures.delete(key);
}
