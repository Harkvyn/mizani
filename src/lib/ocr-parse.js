// Membaca nominal, tanggal, dan bank dari teks hasil OCR bukti transfer.
// Hasilnya hanya saran; petugas Keuangan tetap memverifikasi.

const MONTHS = {
  jan: 1,
  januari: 1,
  january: 1,
  feb: 2,
  februari: 2,
  february: 2,
  pebruari: 2,
  mar: 3,
  maret: 3,
  march: 3,
  apr: 4,
  april: 4,
  mei: 5,
  may: 5,
  jun: 6,
  juni: 6,
  june: 6,
  jul: 7,
  juli: 7,
  july: 7,
  agu: 8,
  agt: 8,
  agustus: 8,
  aug: 8,
  august: 8,
  sep: 9,
  sept: 9,
  september: 9,
  okt: 10,
  oktober: 10,
  oct: 10,
  october: 10,
  nov: 11,
  nopember: 11,
  november: 11,
  des: 12,
  desember: 12,
  dec: 12,
  december: 12,
};

const BANKS = [
  ["BCA", /\bbca\b|bank central asia|klikbca|m-?bca/i],
  ["BRI", /\bbri\b|bank rakyat|brimo/i],
  ["BNI", /\bbni\b|bank negara/i],
  ["Mandiri", /mandiri|livin/i],
  ["BSI", /\bbsi\b|syariah indonesia/i],
  ["CIMB Niaga", /cimb|octo/i],
  ["Permata", /permata/i],
  ["Danamon", /danamon/i],
  ["BTN", /\bbtn\b/i],
  ["Bank Jago", /\bjago\b/i],
  ["SeaBank", /seabank/i],
  ["BPD Jatim", /bank jatim|bpd jatim/i],
  ["OVO", /\bovo\b/i],
  ["DANA", /\bdana\b/i],
  ["GoPay", /gopay/i],
  ["ShopeePay", /shopeepay/i],
];

const AMOUNT_KEYWORDS = /(total|jumlah|nominal|amount|transfer|sebesar|dibayar|bayar)/i;
const NOISE_KEYWORDS =
  /(biaya admin|admin fee|fee|saldo|balance|no\.?\s*ref|rekening|account|va\b|virtual)/i;

function toNumber(raw) {
  let s = raw.replace(/\s/g, "");
  // buang desimal ,00 atau .00
  s = s.replace(/[.,]\d{2}$/, "");
  s = s.replace(/[.,]/g, "");
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

export function parseAmount(text) {
  const lines = text.split(/\r?\n/);
  const candidates = [];
  const numberRe = /(?:rp\.?|idr)?\s*((?:\d{1,3}(?:[.,]\d{3})+|\d{4,})(?:[.,]\d{2})?)/gi;
  lines.forEach((line, i) => {
    for (const m of line.matchAll(numberRe)) {
      const value = toNumber(m[1]);
      if (!value || value < 1000 || value > 100_000_000_000) continue;
      // nomor rekening/referensi biasanya deretan angka panjang tanpa pemisah
      if (/^\d{9,}$/.test(m[1])) continue;
      const context = `${lines[i - 1] || ""} ${line}`;
      let score = 0;
      if (/rp|idr/i.test(m[0])) score += 3;
      if (/[.,]\d{3}/.test(m[1])) score += 1;
      if (AMOUNT_KEYWORDS.test(context)) score += 3;
      if (NOISE_KEYWORDS.test(line)) score -= 4;
      candidates.push({ value, score });
    }
  });
  if (candidates.length === 0) return null;
  candidates.sort((a, b) => b.score - a.score || b.value - a.value);
  return candidates[0].value;
}

function validDate(y, m, d) {
  if (y < 100) y += 2000;
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCMonth() !== m - 1 || y < 2000 || y > 2100) return null;
  return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

export function parseDate(text) {
  const numeric = text.match(/\b(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{2,4})\b/);
  if (numeric) {
    const r = validDate(Number(numeric[3]), Number(numeric[2]), Number(numeric[1]));
    if (r) return r;
  }
  const iso = text.match(/\b(20\d{2})-(\d{2})-(\d{2})\b/);
  if (iso) {
    const r = validDate(Number(iso[1]), Number(iso[2]), Number(iso[3]));
    if (r) return r;
  }
  const named = text.match(/\b(\d{1,2})\s+([a-z]{3,9})\.?\s+(\d{2,4})\b/i);
  if (named) {
    const m = MONTHS[named[2].toLowerCase()];
    if (m) return validDate(Number(named[3]), m, Number(named[1]));
  }
  return null;
}

export function parseBank(text) {
  for (const [name, re] of BANKS) if (re.test(text)) return name;
  return null;
}

export function parseTransferText(text) {
  return { amount: parseAmount(text), date: parseDate(text), bank: parseBank(text) };
}
