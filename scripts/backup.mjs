import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import { PrismaClient } from "@prisma/client";
import { pg, databaseSnapshot, documentSnapshot, fileHash, equal } from "./backup-lib.mjs";

const output = process.argv[2] && path.resolve(process.argv[2]);
if (!output || !process.env.DATABASE_URL || !process.env.UPLOAD_DIR)
  throw new Error(
    "Isi DATABASE_URL dan UPLOAD_DIR; jalankan: node scripts/backup.mjs /lokasi/backup-baru",
  );
const db = new PrismaClient();
const stage = `${output}.partial-${crypto.randomUUID()}`;
try {
  if (await fs.stat(output).catch(() => null)) throw new Error("Direktori backup tujuan sudah ada");
  await fs.mkdir(stage, { mode: 0o700 });
  const tables = await databaseSnapshot(db);
  const documents = await documentSnapshot(db, process.env.UPLOAD_DIR);
  await pg(
    "pg_dump",
    ["--format=custom", "--no-owner", "--no-privileges", "--file", path.join(stage, "db.dump")],
    process.env.DATABASE_URL,
  );
  await fs.chmod(path.join(stage, "db.dump"), 0o600);
  await fs.mkdir(path.join(stage, "uploads"), { mode: 0o700 });
  for (const filename of Object.keys(documents))
    await fs.copyFile(
      path.join(process.env.UPLOAD_DIR, filename),
      path.join(stage, "uploads", filename),
    );
  const copied = await documentSnapshot(db, path.join(stage, "uploads"));
  if (!equal(tables, await databaseSnapshot(db)) || !equal(documents, copied))
    throw new Error(
      "Data berubah selama backup. Hentikan penulisan aplikasi dan ulangi; backup belum dinyatakan berhasil.",
    );
  const manifest = {
    version: 1,
    createdAt: new Date().toISOString(),
    tables,
    documents,
    dumpSha256: await fileHash(path.join(stage, "db.dump")),
  };
  await fs.writeFile(path.join(stage, "manifest.json"), JSON.stringify(manifest, null, 2), {
    mode: 0o600,
  });
  await fs.rename(stage, output);
  console.log(
    JSON.stringify({
      ok: true,
      backup: output,
      tables: Object.keys(tables).length,
      documents: Object.keys(documents).length,
    }),
  );
} finally {
  await db.$disconnect();
}
