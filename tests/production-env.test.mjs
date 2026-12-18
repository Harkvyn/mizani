import { test } from "node:test";
import assert from "node:assert/strict";
import { productionEnvErrors } from "../scripts/production-env.mjs";

const valid = {
  DATABASE_URL: "postgresql://user:secret@database.internal:5432/mizani",
  AUTH_URL: "https://mizani.example.com",
  AUTH_SECRET: "a".repeat(32),
  AUTH_GOOGLE_ID: "google-id",
  AUTH_GOOGLE_SECRET: "google-secret",
  ADMIN_EMAILS: "admin@example.com",
  AUTH_DEV_LOGIN: "false",
  AUTH_TRUST_HOST: "true",
  UPLOAD_DIR: "/app/storage/uploads",
  INTERNAL_CRON_ENABLED: "true",
};

test("profil produksi valid, termasuk PostgreSQL internal dan volume", () => {
  assert.deepEqual(productionEnvErrors(valid), []);
});

test("konfigurasi lokal ditolak dan error tidak menampilkan secret", () => {
  const secret = "private-password";
  const errors = productionEnvErrors({
    ...valid,
    DATABASE_URL: `postgresql://user:${secret}@localhost:5432/dev`,
    AUTH_URL: "http://localhost:3000",
    AUTH_DEV_LOGIN: "true",
    UPLOAD_DIR: "./storage/uploads",
  });
  for (const key of ["DATABASE_URL", "AUTH_URL", "AUTH_DEV_LOGIN", "UPLOAD_DIR"])
    assert.ok(errors.some((e) => e.includes(key)));
  assert.ok(!errors.join("\n").includes(secret));
});

test("proxy, secret auth, dan login Google wajib siap sebelum startup", () => {
  const errors = productionEnvErrors({
    ...valid,
    AUTH_TRUST_HOST: undefined,
    AUTH_SECRET: "short",
    AUTH_GOOGLE_SECRET: "",
  });
  for (const key of ["AUTH_TRUST_HOST", "AUTH_SECRET", "AUTH_GOOGLE_SECRET"])
    assert.ok(errors.some((e) => e.includes(key)));
});

test("integrasi Telegram tidak boleh terisi sebagian atau secret webhook ilegal", () => {
  assert.ok(
    productionEnvErrors({ ...valid, TELEGRAM_BOT_TOKEN: "token" }).some((e) =>
      e.includes("TELEGRAM_WEBHOOK_SECRET"),
    ),
  );
  assert.ok(
    productionEnvErrors({
      ...valid,
      TELEGRAM_BOT_TOKEN: "token",
      TELEGRAM_BOT_USERNAME: "bot",
      TELEGRAM_WEBHOOK_SECRET: "bad secret!",
    }).some((e) => e.includes("TELEGRAM_WEBHOOK_SECRET")),
  );
});

test("cron eksternal membutuhkan secret, dan mode cron harus jelas", () => {
  assert.ok(
    productionEnvErrors({ ...valid, INTERNAL_CRON_ENABLED: "false" }).some((e) =>
      e.includes("CRON_SECRET"),
    ),
  );
  assert.deepEqual(
    productionEnvErrors({ ...valid, INTERNAL_CRON_ENABLED: "false", CRON_SECRET: "secret" }),
    [],
  );
  assert.ok(
    productionEnvErrors({ ...valid, INTERNAL_CRON_ENABLED: "no" }).some((e) =>
      e.includes("INTERNAL_CRON_ENABLED"),
    ),
  );
});
