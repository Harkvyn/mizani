"use server";

import { prisma } from "@/lib/db";
import { audit, changeReason, lockResource } from "@/lib/audit";
import { keyToDbDate } from "@/lib/time";
import { refreshCase, caseForStaff } from "./shared";

export async function addTimelineAction(fd) {
  const caseId = String(fd.get("caseId"));
  const { user } = await caseForStaff(caseId, ["ADMIN", "ADVOKAT", "STAFF"]);
  const date = String(fd.get("date") || "");
  const title = String(fd.get("title") || "").trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || title.length < 2)
    return { error: "Isi tanggal dan judul" };
  const status = ["RENCANA", "BERJALAN", "SELESAI"].includes(String(fd.get("status")))
    ? String(fd.get("status"))
    : "RENCANA";
  await prisma.$transaction(async (tx) => {
    const entry = await tx.timelineEntry.create({
      data: {
        caseId,
        date: keyToDbDate(date),
        title: title.slice(0, 200),
        note: String(fd.get("note") || "").trim() || null,
        status,
        visibleToClient: fd.get("visible") === "on",
        createdById: user.id,
      },
    });
    await audit(
      tx,
      user,
      "TimelineEntry",
      entry.id,
      "CREATE",
      null,
      entry,
      "Tambah tahapan perkara",
      caseId,
    );
  });
  refreshCase(caseId);
  return { ok: "Ditambahkan ke timeline." };
}

export async function updateTimelineAction(fd) {
  const id = String(fd.get("entryId"));
  const entry = await prisma.timelineEntry.findUniqueOrThrow({ where: { id } });
  const { user } = await caseForStaff(entry.caseId, ["ADMIN", "ADVOKAT", "STAFF"]);
  const reason = changeReason(fd);
  if (!reason) return { error: "Isi alasan perubahan (5–1000 karakter)" };
  const data = {};
  const archive = fd.get("delete") === "1";
  if (archive) data.archivedAt = new Date();
  else {
    if (fd.has("status")) {
      const status = String(fd.get("status"));
      if (!["RENCANA", "BERJALAN", "SELESAI"].includes(status))
        return { error: "Status tidak valid" };
      data.status = status;
    }
    if (fd.has("visible")) data.visibleToClient = fd.get("visible") === "1";
  }
  await prisma.$transaction(async (tx) => {
    await lockResource(tx, `timeline:${id}`);
    const before = await tx.timelineEntry.findUniqueOrThrow({ where: { id } });
    if (before.archivedAt) return;
    const after = await tx.timelineEntry.update({ where: { id }, data });
    await audit(
      tx,
      user,
      "TimelineEntry",
      id,
      archive ? "ARCHIVE" : "UPDATE",
      before,
      after,
      reason,
      entry.caseId,
    );
  });
  refreshCase(entry.caseId);
  return { ok: archive ? "Tahapan diarsipkan. Riwayat tetap tersimpan." : "Tahapan diperbarui." };
}
