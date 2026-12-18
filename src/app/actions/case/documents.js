"use server";

import { prisma } from "@/lib/db";
import { requireUser, isStaff } from "@/lib/session";
import { storeFile, validateFile } from "@/lib/files";
import { hit } from "@/lib/rate-limit";
import { notifyUser } from "@/lib/notify";
import { DOCUMENT_CATEGORIES } from "@/lib/config";
import { refreshCase, caseForStaff } from "./shared";
import { canAccessCaseTeam } from "@/lib/case-access";
import { audit } from "@/lib/audit";

export async function uploadDocumentAction(fd) {
  const user = await requireUser();
  const caseId = String(fd.get("caseId"));
  const c = await prisma.case.findUnique({ where: { id: caseId }, include: { members: true } });
  const staff = isStaff(user);
  if (!c || (staff ? !canAccessCaseTeam(user, c) : c.clientId !== user.id))
    return { error: "Perkara tidak ditemukan" };
  if (staff && user.role === "KEUANGAN") return { error: "Keuangan hanya bisa melihat dokumen" };
  if (!hit(`upload:${user.id}`, 30, 10 * 60_000))
    return { error: "Terlalu banyak unggahan, coba lagi beberapa menit lagi." };
  const file = fd.get("file");
  const err = validateFile(file);
  if (err) return { error: err };
  const category = DOCUMENT_CATEGORIES.includes(String(fd.get("category")))
    ? String(fd.get("category"))
    : "Lainnya";
  const { storedName } = await storeFile(file);
  await prisma.$transaction(async (tx) => {
    const doc = await tx.document.create({
      data: {
        caseId,
        uploadedById: user.id,
        category,
        filename: file.name.slice(0, 200),
        storedName,
        mimeType: file.type,
        size: file.size,
        sharedWithClient: staff ? fd.get("shared") === "on" : true,
      },
    });
    await audit(
      tx,
      user,
      "Document",
      doc.id,
      "UPLOAD",
      null,
      doc,
      "Unggah dokumen perkara",
      caseId,
    );
  });
  if (!staff) {
    await notifyUser(
      c.leadLawyerId,
      "dokumen_client",
      `<b>📎 Dokumen baru dari client · ${c.code}</b>\n${file.name}`,
    );
  }
  refreshCase(caseId);
  return { ok: "Dokumen diunggah." };
}

export async function toggleDocumentShareAction(fd) {
  const id = String(fd.get("documentId"));
  const before = await prisma.document.findUniqueOrThrow({ where: { id } });
  const { user } = await caseForStaff(before.caseId, ["ADMIN", "ADVOKAT", "STAFF"]);
  const doc = await prisma.$transaction(async (tx) => {
    const current = await tx.document.findUniqueOrThrow({ where: { id } });
    const after = await tx.document.update({
      where: { id },
      data: { sharedWithClient: fd.get("shared") === "1" },
    });
    await audit(
      tx,
      user,
      "Document",
      id,
      "SHARE",
      current,
      after,
      after.sharedWithClient ? "Bagikan ke client" : "Cabut akses client",
      before.caseId,
    );
    return after;
  });
  refreshCase(doc.caseId);
}
