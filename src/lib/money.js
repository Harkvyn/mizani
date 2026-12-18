export function formatRupiah(value) {
  const n = typeof value === "bigint" ? value : BigInt(Math.round(Number(value || 0)));
  const neg = n < 0n;
  const s = (neg ? -n : n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return `${neg ? "−" : ""}Rp${s}`;
}

// "Rp 1.500.000" / "1500000" / "1,500,000.00" → 1500000n
export function parseRupiah(input) {
  if (input == null) return null;
  let s = String(input).replace(/rp|idr|\s/gi, "");
  s = s.replace(/[.,]\d{2}$/, "");
  s = s.replace(/[^\d]/g, "");
  if (!s) return null;
  return BigInt(s);
}

export function sumBig(values) {
  return values.reduce((a, b) => a + BigInt(b || 0), 0n);
}
