import path from "node:path";

// Hanya kembalikan nama variabel/petunjuk; jangan masukkan nilai secret ke error.
export function productionEnvErrors(env) {
  const errors = [];
  const required = [
    "DATABASE_URL",
    "AUTH_SECRET",
    "AUTH_URL",
    "AUTH_GOOGLE_ID",
    "AUTH_GOOGLE_SECRET",
    "ADMIN_EMAILS",
  ];
  for (const key of required) {
    if (!env[key]?.trim()) errors.push(`${key} wajib diisi`);
  }
  if (env.AUTH_SECRET && env.AUTH_SECRET.length < 32)
    errors.push("AUTH_SECRET minimal 32 karakter");
  if (env.AUTH_DEV_LOGIN !== "false") errors.push("AUTH_DEV_LOGIN harus false");
  if (env.AUTH_TRUST_HOST !== "true")
    errors.push("AUTH_TRUST_HOST harus true di belakang proxy HTTPS");
  try {
    const url = new URL(env.AUTH_URL);
    if (
      url.protocol !== "https:" ||
      ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname) ||
      url.username ||
      url.password ||
      url.pathname !== "/" ||
      url.search ||
      url.hash
    ) {
      errors.push("AUTH_URL harus origin HTTPS produksi tanpa path atau kredensial");
    }
  } catch {
    errors.push("AUTH_URL harus URL yang valid");
  }
  try {
    const url = new URL(env.DATABASE_URL);
    if (
      !["postgres:", "postgresql:"].includes(url.protocol) ||
      ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)
    ) {
      errors.push("DATABASE_URL harus PostgreSQL produksi yang dapat diakses container");
    }
  } catch {
    errors.push("DATABASE_URL harus URL PostgreSQL yang valid");
  }
  if (!env.UPLOAD_DIR || !path.isAbsolute(env.UPLOAD_DIR))
    errors.push("UPLOAD_DIR harus path absolut pada volume persisten");
  if (env.INTERNAL_CRON_ENABLED && !["true", "false"].includes(env.INTERNAL_CRON_ENABLED))
    errors.push("INTERNAL_CRON_ENABLED harus true atau false");
  if (env.INTERNAL_CRON_ENABLED === "false" && !env.CRON_SECRET)
    errors.push("CRON_SECRET wajib untuk cron eksternal");
  const telegramKeys = ["TELEGRAM_BOT_TOKEN", "TELEGRAM_BOT_USERNAME", "TELEGRAM_WEBHOOK_SECRET"];
  if (telegramKeys.some((key) => env[key])) {
    for (const key of telegramKeys)
      if (!env[key]) errors.push(`${key} wajib untuk integrasi Telegram`);
    if (env.TELEGRAM_WEBHOOK_SECRET && !/^[A-Za-z0-9_-]{1,256}$/.test(env.TELEGRAM_WEBHOOK_SECRET))
      errors.push("TELEGRAM_WEBHOOK_SECRET harus 1–256 karakter A-Z, a-z, 0-9, _ atau -");
  }
  return errors;
}
