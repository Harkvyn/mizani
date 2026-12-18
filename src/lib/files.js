import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { prisma } from "@/lib/db";
import { documentAllowed } from "@/lib/case-access";

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
const ALLOWED = {
  "application/pdf": ".pdf",
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "application/msword": ".doc",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": ".docx",
  "application/vnd.ms-excel": ".xls",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": ".xlsx",
  "text/plain": ".txt",
};

export function uploadDir() {
  return path.resolve(process.env.UPLOAD_DIR || "./storage/uploads");
}

export function validateFile(file, { imagesOnly = false } = {}) {
  if (!file || typeof file === "string" || file.size === 0) return "Pilih file terlebih dahulu";
  if (file.size > MAX_UPLOAD_BYTES) return "Ukuran file maksimal 10 MB";
  if (!ALLOWED[file.type]) return "Format file tidak didukung";
  if (imagesOnly && !file.type.startsWith("image/"))
    return "Bukti transfer harus berupa gambar (JPG/PNG/WebP)";
  return null;
}

export async function storeFile(file) {
  const storedName = `${crypto.randomUUID()}${ALLOWED[file.type]}`;
  await fs.mkdir(uploadDir(), { recursive: true });
  const buffer = Buffer.from(await file.arrayBuffer());
  await fs.writeFile(path.join(uploadDir(), storedName), buffer);
  return { storedName, buffer };
}

export async function readStoredFile(storedName) {
  return fs.readFile(path.join(uploadDir(), path.basename(storedName)));
}

export async function canAccessDocument(user, doc) {
  if (!user || !doc.caseId) return false;
  const [c, payment] = await Promise.all([
    prisma.case.findUnique({ where: { id: doc.caseId }, include: { members: true } }),
    prisma.payment.findUnique({ where: { proofDocumentId: doc.id }, select: { id: true } }),
  ]);
  return documentAllowed(user, { ...doc, payment }, c);
}
