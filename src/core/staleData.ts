export function isDataFresh(
  fetchedAtMs: number | null | undefined,
  maxAgeHours: number,
  nowMs: number = Date.now()
): boolean {
  if (!fetchedAtMs || fetchedAtMs <= 0) return false;
  const ageMs = nowMs - fetchedAtMs;
  if (ageMs < 0) return true;
  return ageMs <= maxAgeHours * 60 * 60 * 1000;
}
