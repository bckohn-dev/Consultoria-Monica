// Read compatibility for stored numbers; unknown values must never become zero.
// Administrative writes keep the stricter numeric-only validation contract.
export function propertyNumber(value) {
  if (typeof value !== 'number' && typeof value !== 'string') return null;
  if (typeof value === 'string' && !value.trim()) return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}
