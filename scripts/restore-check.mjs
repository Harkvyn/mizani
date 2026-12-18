import fs from "node:fs/promises";
import path from "node:path";
import { PrismaClient } from "@prisma/client";
import { pg, databaseSnapshot, documentSnapshot, fileHash, equal } from "./backup-lib.mjs";

const backup = process.argv[2] && path.resolve(process.argv[2]);
const url = process.env.RESTORE_DATABASE_URL;
const uploads = process.env.RESTORE_UPLOAD_DIR && path.resolve(process.env.RESTORE_UPLOAD_DIR);
if (!backup || !url || !uploads)
  throw new Error(
    "Isi RESTORE_DATABASE_URL dan RESTORE_UPLOAD_DIR; jalankan: node scripts/restore-check.mjs /lokasi/backup",
  );
const db = new PrismaClient({ datasourceUrl: url });
try {
  const manifest = JSON.parse(await fs.readFile(path.join(backup, "manifest.json"), "utf8"));
  if (
    manifest.version !== 1 ||
    manifest.dumpSha256 !== (await fileHash(path.join(backup, "db.dump")))
  )
    throw new Error("Checksum dump tidak cocok");
  if (
    (
      await db.$queryRaw`SELECT tablename FROM pg_tables WHERE schemaname NOT IN ('pg_catalog', 'information_schema')`
    ).length
  )
    throw new Error("Restore hanya diizinkan ke database kosong");
  if (await fs.stat(uploads).catch(() => null))
    throw new Error("Direktori restore dokumen harus belum ada");
  for (const [name, expected] of Object.entries(manifest.documents)) {
    if (name !== path.basename(name)) throw new Error("Nama file tidak aman");
    const file = path.join(backup, "uploads", name);
    const stat = await fs.lstat(file);
    if (
      !stat.isFile() ||
      stat.isSymbolicLink() ||
      stat.size !== expected.size ||
      (await fileHash(file)) !== expected.sha256
    )
      throw new Error("Checksum berkas backup tidak cocok");
  }
  // Tidak memakai --clean: database aplikasi yang berisi data selalu ditolak.
  await pg(
    "pg_restore",
    [
      "--exit-on-error",
      "--no-owner",
      "--no-privileges",
      "--dbname",
      decodeURIComponent(new URL(url).pathname.slice(1)),
      path.join(backup, "db.dump"),
    ],
    url,
  );
  await fs.mkdir(uploads, { mode: 0o700 });
  for (const name of Object.keys(manifest.documents)) {
    if (name !== path.basename(name)) throw new Error("Nama file tidak aman");
    await fs.copyFile(path.join(backup, "uploads", name), path.join(uploads, name));
  }
  const tables = await databaseSnapshot(db);
  const documents = await documentSnapshot(db, uploads);
  if (!equal(manifest.tables, tables) || !equal(manifest.documents, documents))
    throw new Error("Hasil restore tidak cocok dengan manifest backup");
  const evidence = {
    ok: true,
    checkedAt: new Date().toISOString(),
    tables: Object.keys(tables).length,
    documents: Object.keys(documents).length,
    dumpSha256: manifest.dumpSha256,
  };
  await fs.writeFile(
    path.join(uploads, "restore-evidence.json"),
    JSON.stringify(evidence, null, 2),
    { mode: 0o600 },
  );
  console.log(JSON.stringify(evidence));
} finally {
  await db.$disconnect();
}
