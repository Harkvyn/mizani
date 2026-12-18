// Semua jadwal memakai WIB (UTC+7, tanpa daylight saving), jadi cukup geser offset tetap.
const OFFSET_MS = 7 * 60 * 60 * 1000;
const TZ = "Asia/Jakarta";

export function wibParts(date) {
  const d = new Date(date.getTime() + OFFSET_MS);
  return {
    y: d.getUTCFullYear(),
    m: d.getUTCMonth() + 1,
    d: d.getUTCDate(),
    minutes: d.getUTCHours() * 60 + d.getUTCMinutes(),
    dow: d.getUTCDay(),
  };
}

export function fromWib(key, minutes = 0) {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d, 0, minutes) - OFFSET_MS);
}

export function dateKey(date) {
  const p = wibParts(date);
  return `${p.y}-${String(p.m).padStart(2, "0")}-${String(p.d).padStart(2, "0")}`;
}

export function addDays(key, n) {
  const [y, m, d] = key.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + n));
  return t.toISOString().slice(0, 10);
}

export function dayOfWeek(key) {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

// Senin dari minggu yang memuat tanggal tersebut
export function weekStart(key) {
  const dow = dayOfWeek(key);
  return addDays(key, dow === 0 ? -6 : 1 - dow);
}

// Kolom @db.Date disimpan sebagai tengah malam UTC
export function keyToDbDate(key) {
  return new Date(`${key}T00:00:00Z`);
}

export function dbDateToKey(date) {
  return date.toISOString().slice(0, 10);
}

export function addMinutes(date, n) {
  return new Date(date.getTime() + n * 60000);
}

export function formatDate(date, opts = {}) {
  return new Intl.DateTimeFormat("id-ID", {
    timeZone: TZ,
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    ...opts,
  }).format(date);
}

export function formatShortDate(date) {
  return new Intl.DateTimeFormat("id-ID", {
    timeZone: TZ,
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

export function formatTime(date) {
  return new Intl.DateTimeFormat("id-ID", {
    timeZone: TZ,
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export function formatRange(start, end) {
  return `${formatDate(start)} · ${formatTime(start)}–${formatTime(end)} WIB`;
}

export function minutesToLabel(minutes) {
  const h = String(Math.floor(minutes / 60)).padStart(2, "0");
  const m = String(minutes % 60).padStart(2, "0");
  return `${h}.${m}`;
}
