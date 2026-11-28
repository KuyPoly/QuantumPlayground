// Number and text formatting helpers.

/** Probability as a percentage: "100%", "0.05%" for tiny values, otherwise one decimal. */
export function pct(x: number): string {
  const v = x * 100;
  if (v >= 99.95) return "100%";
  if (v > 0 && v < 0.1) return v.toFixed(2) + "%";
  return v.toFixed(1) + "%";
}

/** Radians to degrees, e.g. "7.18°". */
export function deg(rad: number): string {
  return ((rad * 180) / Math.PI).toFixed(2) + "°";
}

/** Fixed decimals with a real minus sign (−) so columns of amplitudes line up. */
export function signed(x: number, digits = 3): string {
  return (x < 0 ? "−" : "") + Math.abs(x).toFixed(digits);
}

/** Basis-state index as an n-bit string, e.g. bin(5, 4) = "0101". */
export function bin(i: number, n: number): string {
  return i.toString(2).padStart(n, "0");
}
