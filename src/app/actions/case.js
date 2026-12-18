"use server";

import { redirect } from "next/navigation";
import { caseSchema } from "@/lib/validation/case";
import { prisma } from "@/lib/db";
import { requireStaff } from "@/lib/session";
import { audit, changeReason, lockResource } from "@/lib/audit";
import { genCode } from "@/lib/codes";
import { notifyUser } from "@/lib/notify";
import { keyToDbDate } from "@/lib/time";
import { APP_URL, refreshCase, caseForStaff } from "./case/shared";

export async function createCaseAction(fd) {
  const user = await requireStaff(["ADMIN", "ADVOKAT"]);
  const consultationId = String(fd.get("consultationId") || "") || null;
  const parsed = caseSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const d = parsed.data;
  if (consultationId) {
    const consult = await prisma.consultation.findFirst({
      where: {
        id: consultationId,
        clientId: d.clientId,
        ...(user.role === "ADMIN" ? {} : { assignedToId: user.id }),
      },
    });
    if (!consult) return { error: "Konsultasi tidak ditemukan" };
    const exists = await prisma.case.findUnique({ where: { consultationId } });
    if (exists) return { error: "Konsultasi ini sudah menjadi perkara" };
  }
  if (user.role !== "ADMIN" && (d.leadLawyerId !== user.id || fd.getAll("members").length))
    return {
      error:
        "Hanya Admin yang dapat menetapkan tim. Advokat dapat membuka perkara untuk dirinya sendiri.",
    };
  const members = [
    ...new Set(
      fd
        .getAll("members")
        .map(String)
        .filter((m) => m && m !== d.leadLawyerId),
    ),
  ];
  const teamError = await validateTeam(d.leadLawyerId, members);
  if (teamError) return { error: teamError };
  const c = await prisma.$transaction(async (tx) => {
    const created = await tx.case.create({
      data: {
        code: genCode("PK"),
        consultationId,
        clientId: d.clientId,
        areaId: d.areaId,
        leadLawyerId: d.leadLawyerId,
        entity: d.entity,
        type: d.type,
        title: d.title,
        description: d.description || null,
        members: { create: members.map((userId) => ({ userId })) },
        timeline: {
          create: {
            date: keyToDbDate(new Date().toISOString().slice(0, 10)),
            title: "Perkara dibuka",
            status: "SELESAI",
            createdById: user.id,
            visibleToClient: true,
          },
        },
      },
    });
    await audit(
      tx,
      user,
      "Case",
      created.id,
      "CREATE",
      null,
      { ...created, members },
      "Buka perkara dan tetapkan tim",
      created.id,
    );
    return created;
  });
  if (d.leadLawyerId !== user.id) {
    await notifyUser(
      d.leadLawyerId,
      "perkara_baru",
      `<b>⚖️ Perkara baru · ${c.code}</b>\n${c.title}\n\n${APP_URL()}/panel/perkara/${c.id}`,
    );
  }
  redirect(`/panel/perkara/${c.id}`);
}

export async function updateCaseAction(fd) {
  const id = String(fd.get("caseId"));
  const { user, c } = await caseForStaff(id, ["ADMIN", "ADVOKAT", "STAFF"]);
  const status = String(fd.get("status"));
  if (!["AKTIF", "SELESAI", "DITUTUP"].includes(status)) return { error: "Status tidak valid" };
  const canReassign = user.role === "ADMIN";
  const reason = changeReason(fd);
  if (!reason) return { error: "Isi alasan perubahan (5–1000 karakter)" };
  const leadLawyerId = canReassign
    ? String(fd.get("leadLawyerId") || c.leadLawyerId)
    : c.leadLawyerId;
  const members = [
    ...new Set(
      fd
        .getAll("members")
        .map(String)
        .filter((m) => m && m !== leadLawyerId),
    ),
  ];
  if (canReassign) {
    const error = await validateTeam(leadLawyerId, members);
    if (error) return { error };
  } else if (
    (fd.has("leadLawyerId") && String(fd.get("leadLawyerId")) !== c.leadLawyerId) ||
    fd.has("members")
  ) {
    return { error: "Hanya Admin yang dapat mengganti tim" };
  }
  await prisma.$transaction(async (tx) => {
    await lockResource(tx, `case:${id}`);
    const before = await tx.case.findUniqueOrThrow({ where: { id }, include: { members: true } });
    await tx.case.update({
      where: { id },
      data: {
        status,
        title: String(fd.get("title") || c.title).trim(),
        description: String(fd.get("description") || "").trim() || null,
        ...(canReassign ? { leadLawyerId } : {}),
      },
    });
    if (canReassign) {
      await tx.caseMember.deleteMany({ where: { caseId: id } });
      await tx.caseMember.createMany({ data: members.map((userId) => ({ caseId: id, userId })) });
    }
    const after = await tx.case.findUniqueOrThrow({ where: { id }, include: { members: true } });
    await audit(tx, user, "Case", id, "UPDATE", before, after, reason, id);
  });
  if (leadLawyerId !== c.leadLawyerId) {
    await notifyUser(
      c.leadLawyerId,
      "perkara_dialihkan",
      `<b>Perkara ${c.code} dialihkan</b>\n${c.title} kini dipegang advokat lain.`,
    );
    await notifyUser(
      leadLawyerId,
      "perkara_baru",
      `<b>⚖️ Perkara baru · ${c.code}</b>\n${c.title}\n\n${APP_URL()}/panel/perkara/${c.id}`,
    );
  }
  refreshCase(id);
  return { ok: "Perkara diperbarui." };
}

async function validateTeam(leadLawyerId, members) {
  const lead = await prisma.user.findFirst({
    where: { id: leadLawyerId, role: "ADVOKAT", active: true },
  });
  if (!lead) return "Advokat utama harus akun advokat aktif";
  const ids = [...new Set(members)];
  const count = await prisma.user.count({
    where: { id: { in: ids }, active: true, role: { in: ["ADVOKAT", "STAFF", "KEUANGAN"] } },
  });
  return count === ids.length ? null : "Anggota tim harus akun petugas aktif";
}
