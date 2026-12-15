// Stored property flags may predate the boolean-only admin input contract.
// Preserve legacy truthiness for other values (for example numeric garage counts).
// This is a display/filter compatibility helper, never an authorization validator.
export function propertyFlag(value) {
  if (typeof value === 'string') {
    const flag = value.trim().toLowerCase();
    if (flag === 'false') return false;
    if (flag === 'true') return true;
  }
  return Boolean(value);
}
