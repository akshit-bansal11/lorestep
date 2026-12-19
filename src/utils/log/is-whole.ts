/** True when `value` (trimmed) is a whole number from `min` to `max` inclusive. */
export function isWhole(value: string, min: number, max: number): boolean {
  const trimmed = value.trim();
  if (!/^\d+$/.test(trimmed)) return false;
  const number = Number(trimmed);
  return number >= min && number <= max;
}
