import { productionEnvErrors } from "./production-env.mjs";

const errors = productionEnvErrors(process.env);
if (errors.length) {
  for (const message of errors) console.error(`[env] ${message}`);
  process.exitCode = 1;
} else {
  console.log("[env] Konfigurasi produksi valid (nilai secret disembunyikan).");
}
