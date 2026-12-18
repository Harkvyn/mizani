"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { requireStaff } from "@/lib/session";
import { staffSchedule, closeConsultation, availableSlots, ScheduleError } from "@/lib/scheduler";
import { fromWib } from "@/lib/time";
import { roundUpToSlot as roundSlot } from "@/lib/schedule";
import { groupSlots } from "@/lib/slots";

const SCHEDULERS = ["ADMIN", "ADVOKAT", "STAFF"];
const REASSIGNERS = ["ADMIN", "STAFF"];

async function loadEditable(consultationId) {
  const user = await requireStaff(SCHEDULERS);
  const c = await prisma.consultation.findUnique({ where: { id: consultationId } });
  if (!c) throw new ScheduleError("Konsultasi tidak ditemukan");
  if (user.role === "ADVOKAT" && c.assignedToId !== user.id) {
    throw new ScheduleError("Advokat hanya bisa mengubah konsultasi miliknya sendiri");
  }
  return { user, c };
}

function refresh(id) {
  revalidatePath(`/panel/konsultasi/${id}`);
  revalidatePath("/panel/konsultasi");
  revalidatePath("/panel/jadwal");
  revalidatePath("/panel");
}

export async function staffScheduleAction(fd) {
  const consultationId = String(fd.get("consultationId"));
  try {
    const { user, c } = await loadEditable(consultationId);
    const lawyerId = String(fd.get("lawyerId") || "");
    // Mengganti advokat yang bertugas hanya untuk Admin & Staff
    if (lawyerId !== c.assignedToId && !REASSIGNERS.includes(user.role)) {
      return { error: "Hanya Admin dan Staff yang bisa mengganti advokat yang bertugas" };
    }
    const date = String(fd.get("date") || "");
    const time = String(fd.get("time") || "");
    const durationMin = Number(fd.get("durationMin") || 30);
    if (!lawyerId) return { error: "Pilih advokat" };

    let start = null;
    if (date || time) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time)) {
        return { error: "Isi tanggal dan jam dengan lengkap" };
      }
      const [h, m] = time.split(":").map(Number);
      start = fromWib(date, h * 60 + m);
      if (start < new Date()) return { error: "Jadwal tidak boleh di waktu yang sudah lewat" };
    }
    await staffSchedule({ consultationId, lawyerId, start, durationMin, byUserId: user.id });
  } catch (err) {
    if (err instanceof ScheduleError) return { error: err.message };
    throw err;
  }
  refresh(consultationId);
  return { ok: "Tersimpan. Advokat dan client sudah diberi tahu." };
}

export async function suggestSlotsAction({ consultationId, lawyerId, durationMin }) {
  await requireStaff(SCHEDULERS);
  if (!lawyerId) return [];
  const slots = await availableSlots({
    lawyerId,
    durationMin: Number(durationMin) || 30,
    excludeConsultationId: consultationId,
    from: roundSlot(new Date()),
    days: 7,
  });
  return groupSlots(slots.slice(0, 40));
}

export async function setStatusAction(fd) {
  const consultationId = String(fd.get("consultationId"));
  const status = String(fd.get("status"));
  if (!["SELESAI", "BATAL", "TIDAK_HADIR"].includes(status)) return { error: "Status tidak valid" };
  try {
    const { user } = await loadEditable(consultationId);
    await closeConsultation({ consultationId, status, byUserId: user.id });
  } catch (err) {
    if (err instanceof ScheduleError) return { error: err.message };
    throw err;
  }
  refresh(consultationId);
  return { ok: "Status diperbarui." };
}

export async function saveNoteAction(fd) {
  const consultationId = String(fd.get("consultationId"));
  try {
    await loadEditable(consultationId);
  } catch (err) {
    if (err instanceof ScheduleError) return { error: err.message };
    throw err;
  }
  await prisma.consultation.update({
    where: { id: consultationId },
    data: { internalNote: String(fd.get("internalNote") || "").slice(0, 5000) },
  });
  refresh(consultationId);
  return { ok: "Catatan tersimpan." };
}

export async function markWhatsappContactedAction(fd) {
  const consultationId = String(fd.get("consultationId"));
  try {
    const { user } = await loadEditable(consultationId);
    await prisma.$transaction([
      prisma.consultation.update({ where: { id: consultationId }, data: { status: "SELESAI" } }),
      prisma.scheduleLog.create({
        data: {
          consultationId,
          action: "wa_dihubungi",
          detail: "Client sudah dihubungi via WhatsApp",
          byUserId: user.id,
        },
      }),
    ]);
  } catch (err) {
    if (err instanceof ScheduleError) return { error: err.message };
    throw err;
  }
  refresh(consultationId);
  return { ok: "Ditandai sudah dihubungi." };
}
