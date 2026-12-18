import { execFile } from "node:child_process";
import { promisify } from "node:util";
import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";

export const run = promisify(execFile);
export function connection(url) {
  const u = new URL(url);
  if (u.searchParams.has("schema") && u.searchParams.get("schema") !== "public")
    throw new Error(
      "Backup hanya mendukung schema public; gunakan database terpisah untuk uji restore.",
    );
  for (const key of ["schema", "connection_limit", "pool_timeout", "pgbouncer", "socket_timeout"])
    u.searchParams.delete(key);
  return u.toString();
}
export async function pg(command, args, url) {
  const u = new URL(connection(url));
  const pgEnv = {
    ...process.env,
    PGHOST: u.hostname,
    PGPORT: u.port || "5432",
    PGDATABASE: decodeURIComponent(u.pathname.slice(1)),
    PGUSER: decodeURIComponent(u.username),
    PGPASSWORD: decodeURIComponent(u.password),
    PGCONNECT_TIMEOUT: "15",
  };
  for (const [key, value] of u.searchParams) {
    if (["sslmode", "sslcert", "sslkey", "sslrootcert", "options"].includes(key))
      pgEnv[`PG${key.toUpperCase()}`] = value;
  }
  return run(process.env.PG_BIN ? path.join(process.env.PG_BIN, command) : command, args, {
    env: pgEnv,
    maxBuffer: 16 * 1024 * 1024,
  });
}
export function sha(data) {
  return crypto.createHash("sha256").update(data).digest("hex");
}
export async function fileHash(file) {
  return sha(await fs.readFile(file));
}
export async function databaseSnapshot(db) {
  return db.$transaction(
    async (tx) => {
      const tables =
        await tx.$queryRaw`SELECT tablename FROM pg_tables WHERE schemaname = 'public' ORDER BY tablename`;
      const result = {};
      for (const { tablename } of tables) {
        const safe = tablename.replaceAll('"', '""');
        // JSON tetap berupa teks agar angka BigInt tidak pernah melalui Number.
        const rows = await tx.$queryRawUnsafe(
          `SELECT row_to_json(t)::text AS row FROM "public"."${safe}" t`,
        );
        result[tablename] = {
          count: rows.length,
          sha256: sha(
            rows
              .map((r) => r.row)
              .sort()
              .join("\n"),
          ),
        };
      }
      return result;
    },
    { isolationLevel: "RepeatableRead", timeout: 120000 },
  );
}
export async function documentSnapshot(db, dir) {
  const docs = await db.document.findMany({
    select: { storedName: true, size: true },
    orderBy: { storedName: "asc" },
  });
  const result = {};
  for (const doc of docs) {
    if (doc.storedName !== path.basename(doc.storedName)) throw new Error("Nama file tidak aman");
    const file = path.join(dir, doc.storedName);
    const stat = await fs.lstat(file);
    if (!stat.isFile() || stat.isSymbolicLink() || stat.size !== doc.size)
      throw new Error(`Berkas tidak cocok: ${doc.storedName}`);
    result[doc.storedName] = { size: stat.size, sha256: await fileHash(file) };
  }
  return result;
}
export function equal(a, b) {
  return JSON.stringify(a) === JSON.stringify(b);
}
