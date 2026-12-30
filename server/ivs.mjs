export function validIVs(values) {
  return Array.isArray(values) && values.length === 6
    && values.every(n => Number.isInteger(n) && n >= 0 && n <= 31);
}
