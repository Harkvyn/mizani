import { deliverReminder, reminderWhere } from "@/lib/reminders";
import { genCode } from "@/lib/codes";
import { prisma } from "@/lib/db";
import {
  planAppointment,
  pickLeastLoaded,
  loadWindowEnd,
  isWorkingTime,
  fitsWorkingHours,
  freeSlots,
  isFree,
  normalSearchRange,
  DEFAULT_DURATION,
  SEARCH_HORIZON_DAYS,
} from "@/lib/schedule";
import {
  addDays,
  addMinutes,
  dateKey,
  keyToDbDate,
  weekStart,
  dbDateToKey,
  fromWib,
} from "@/lib/time";
import { DURATIONS } from "@/lib/config";
import { notifyUser, messages } from "@/lib/notify";
import { createCalendarEvent, updateCalendarEvent, deleteCalendarEvent } from "@/lib/google";

const LOCK_KEY = 770101;
const consultInclude = { area: true, client: true, assignedTo: true, appointment: true };

export class ScheduleError extends Error {}

async function lock(tx) {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(${LOCK_KEY})`;
}

export async function loadHolidays(db = prisma) {
  const today = dateKey(new Date());
  const rows = await db.holiday.findMany({
    where: {
      date: { gte: keyToDbDate(addDays(today, -7)), lte: keyToDbDate(addDays(today, 400)) },
    },
  });
  return new Set(rows.map((h) => dbDateToKey(h.date)));
}

async function busyFor(tx, lawyerIds, from, until) {
  const appts = await tx.appointment.findMany({
    where: {
      lawyerId: { in: lawyerIds },
      status: "AKTIF",
      endAt: { gt: from },
      startAt: { lt: until },
    },
    include: { consultation: { select: { urgency: true } } },
  });
  const map = Object.fromEntries(lawyerIds.map((id) => [id, []]));
  for (const a of appts) {
    map[a.lawyerId].push({
      id: a.id,
      start: a.startAt,
      end: a.endAt,
      bumpable: a.consultation.urgency === "NORMAL" && a.autoRescheduleCount === 0,
    });
  }
  return map;
}

async function loadCandidates(tx, lawyers, now, holidays) {
  if (lawyers.length === 0) return [];
  const ids = lawyers.map((l) => l.id);
  const until = addMinutes(now, (SEARCH_HORIZON_DAYS + 7) * 24 * 60);
  const busy = await busyFor(tx, ids, now, until);
  const loadEnd = loadWindowEnd(now, holidays);
  const [apptCounts, waCounts] = await Promise.all([
    tx.appointment.groupBy({
      by: ["lawyerId"],
      where: { lawyerId: { in: ids }, status: "AKTIF", startAt: { gte: now, lt: loadEnd } },
      _count: true,
    }),
    tx.consultation.groupBy({
      by: ["assignedToId"],
      where: { assignedToId: { in: ids }, channel: "WHATSAPP", status: "BARU" },
      _count: true,
    }),
  ]);
  const load = {};
  for (const r of apptCounts) load[r.lawyerId] = (load[r.lawyerId] || 0) + r._count;
  for (const r of waCounts) load[r.assignedToId] = (load[r.assignedToId] || 0) + r._count;
  return lawyers.map((l) => ({
    id: l.id,
    name: l.name || "",
    load: load[l.id] || 0,
    busy: busy[l.id],
  }));
}

async function lawyersForArea(tx, areaId) {
  return tx.user.findMany({
    where: { role: "ADVOKAT", active: true, areas: { some: { areaId } } },
    select: { id: true, name: true },
  });
}

async function dutyLawyer(tx, now) {
  const roster = await tx.dutyRoster.findUnique({
    where: { weekStart: keyToDbDate(weekStart(dateKey(now))) },
    include: { user: true },
  });
  return roster?.user?.active ? roster.user : null;
}

async function adminIds() {
  const admins = await prisma.user.findMany({
    where: { role: "ADMIN", active: true },
    select: { id: true },
  });
  return admins.map((a) => a.id);
}

async function syncCalendar(consultationId) {
  const c = await prisma.consultation.findUnique({
    where: { id: consultationId },
    include: consultInclude,
  });
  if (!c?.appointment || c.channel === "WHATSAPP") return c;
  const lawyer = await prisma.user.findUnique({ where: { id: c.appointment.lawyerId } });
  const ctx = { consultation: c, appointment: c.appointment, lawyer };
  const res = c.appointment.gcalEventId
    ? await updateCalendarEvent(c.appointment.gcalEventId, ctx)
    : await createCalendarEvent(ctx);
  if (res) {
    await prisma.appointment.update({
      where: { id: c.appointment.id },
      data: { gcalEventId: res.eventId, meetLink: res.meetLink ?? c.appointment.meetLink },
    });
    return prisma.consultation.findUnique({
      where: { id: consultationId },
      include: consultInclude,
    });
  }
  return c;
}

function log(tx, consultationId, action, detail, byUserId = null) {
  return tx.scheduleLog.create({ data: { consultationId, action, detail, byUserId } });
}

// ---------- Pengajuan baru ----------

// Pratinjau untuk halaman depan: aturan yang sama dengan pengajuan asli, tanpa menyimpan apa pun
export async function previewSlot({ areaId, urgency }) {
  const now = new Date();
  const holidays = await loadHolidays();
  const area = await prisma.practiceArea.findUnique({ where: { id: areaId } });
  if (!area) return null;
  const lawyers = await lawyersForArea(prisma, area.id);
  const emergency =
    area.slug === "pidana" && urgency === "MENDESAK" && !isWorkingTime(now, holidays);
  const duty = emergency ? await dutyLawyer(prisma, now) : null;
  const candidates = await loadCandidates(prisma, lawyers, now, holidays);
  const plan = planAppointment({ urgency, candidates, holidays, now });
  return {
    areaName: area.name,
    lawyerCount: lawyers.length,
    start: plan.start,
    emergencyDuty: Boolean(duty),
  };
}

export async function createConsultation(input, clientId) {
  const now = new Date();
  const result = await prisma.$transaction(async (tx) => {
    await lock(tx);
    const holidays = await loadHolidays(tx);
    const area = await tx.practiceArea.findUniqueOrThrow({ where: { id: input.areaId } });

    let lawyers = await lawyersForArea(tx, area.id);
    let emergency = false;
    if (area.slug === "pidana" && input.urgency === "MENDESAK" && !isWorkingTime(now, holidays)) {
      const duty = await dutyLawyer(tx, now);
      if (duty) {
        lawyers = [{ id: duty.id, name: duty.name }];
        emergency = true;
      }
    }
    const candidates = await loadCandidates(tx, lawyers, now, holidays);

    let plan;
    if (input.channel === "WHATSAPP") {
      const lawyerId = pickLeastLoaded(candidates);
      plan = {
        lawyerId,
        start: null,
        flagged: !lawyerId,
        flagReason: lawyerId ? null : "Tidak ada advokat untuk bidang ini",
        bump: null,
      };
    } else {
      plan = planAppointment({ urgency: input.urgency, candidates, holidays, now });
    }

    const consultation = await tx.consultation.create({
      data: {
        code: genCode("MZ"),
        clientId,
        areaId: area.id,
        urgency: input.urgency,
        docStatus: input.docStatus,
        summary: input.summary,
        channel: input.channel,
        contactName: input.contactName,
        contactPhone: input.contactPhone,
        contactCity: input.contactCity,
        assignedToId: plan.lawyerId,
        status: plan.start ? "TERJADWAL" : "BARU",
        flagged: plan.flagged,
        flagReason: plan.flagReason,
        appointment: plan.start
          ? {
              create: {
                lawyerId: plan.lawyerId,
                startAt: plan.start,
                endAt: addMinutes(plan.start, DEFAULT_DURATION),
                durationMin: DEFAULT_DURATION,
              },
            }
          : undefined,
      },
    });
    await log(
      tx,
      consultation.id,
      "dibuat",
      plan.flagReason ? `Otomatis · ${plan.flagReason}` : "Dijadwalkan otomatis",
    );

    let bumped = null;
    if (plan.bump) {
      const old = await tx.appointment.findUniqueOrThrow({
        where: { id: plan.bump.appointmentId },
      });
      bumped = await tx.appointment.update({
        where: { id: old.id },
        data: {
          startAt: plan.bump.newStart,
          endAt: addMinutes(plan.bump.newStart, old.durationMin),
          autoRescheduleCount: { increment: 1 },
          reminderSentAt: null,
          reminderLawyerSentAt: null,
          reminderClientSentAt: null,
          reminderAttemptedAt: null,
        },
      });
      await log(
        tx,
        old.consultationId,
        "digeser_otomatis",
        `Digeser karena pengajuan mendesak ${consultation.code}`,
      );
    }
    return { consultationId: consultation.id, bumped, emergency };
  });

  // Efek di luar transaksi: kalender & notifikasi
  const c = await syncCalendar(result.consultationId);
  if (c.assignedToId)
    await notifyUser(c.assignedToId, "tugas_baru", messages.newTask(c, c.appointment));
  await notifyUser(c.clientId, "pengajuan_diterima", messages.clientScheduled(c, c.appointment));
  if (result.emergency) await notifyUser(c.assignedToId, "darurat", messages.emergency(c));
  if (c.flagged) {
    for (const id of await adminIds()) {
      await notifyUser(id, "perlu_tindakan", `⚠ ${c.code} perlu ditangani manual: ${c.flagReason}`);
    }
  }
  if (result.bumped) {
    const b = await syncCalendar(result.bumped.consultationId);
    const reason = "Jadwal digeser otomatis karena ada pengajuan mendesak.";
    await notifyUser(
      b.appointment.lawyerId,
      "jadwal_digeser",
      messages.moved(b, b.appointment, reason),
    );
    await notifyUser(b.clientId, "jadwal_digeser", messages.moved(b, b.appointment, reason));
  }
  return c;
}

// ---------- Ubah jadwal oleh petugas ----------

export async function staffSchedule({ consultationId, lawyerId, start, durationMin, byUserId }) {
  if (!DURATIONS.includes(durationMin)) throw new ScheduleError("Durasi tidak valid");
  const before = await prisma.consultation.findUniqueOrThrow({
    where: { id: consultationId },
    include: consultInclude,
  });
  if (["BATAL", "SELESAI", "TIDAK_HADIR"].includes(before.status)) {
    throw new ScheduleError("Konsultasi sudah ditutup");
  }
  const lawyer = await prisma.user.findFirst({
    where: { id: lawyerId, role: "ADVOKAT", active: true },
  });
  if (!lawyer) throw new ScheduleError("Advokat tidak ditemukan");

  await prisma.$transaction(async (tx) => {
    await lock(tx);
    if (start) {
      const end = addMinutes(start, durationMin);
      const clash = await tx.appointment.findFirst({
        where: {
          lawyerId,
          status: "AKTIF",
          consultationId: { not: consultationId },
          startAt: { lt: end },
          endAt: { gt: start },
        },
        include: { consultation: true },
      });
      if (clash)
        throw new ScheduleError(`Bentrok dengan ${clash.consultation.code} milik ${lawyer.name}`);
      await tx.appointment.upsert({
        where: { consultationId },
        update: {
          lawyerId,
          startAt: start,
          endAt: end,
          durationMin,
          reminderSentAt: null,
          reminderLawyerSentAt: null,
          reminderClientSentAt: null,
          reminderAttemptedAt: null,
          status: "AKTIF",
        },
        create: { consultationId, lawyerId, startAt: start, endAt: end, durationMin },
      });
    } else if (before.appointment) {
      await tx.appointment.update({ where: { consultationId }, data: { lawyerId } });
    }
    await tx.consultation.update({
      where: { id: consultationId },
      data: {
        assignedToId: lawyerId,
        status: start || before.appointment ? "TERJADWAL" : before.status,
        flagged: false,
        flagReason: null,
      },
    });
    const parts = [];
    if (before.assignedToId !== lawyerId) parts.push(`Dialihkan ke ${lawyer.name}`);
    if (start) parts.push(`Jadwal diatur manual (${durationMin} menit)`);
    await log(tx, consultationId, "diubah_petugas", parts.join(" · ") || "Diperbarui", byUserId);
  });

  const c = await syncCalendar(consultationId);
  const lawyerChanged = before.assignedToId !== lawyerId;
  if (lawyerChanged) {
    if (before.assignedToId) {
      await notifyUser(
        before.assignedToId,
        "tugas_dibatalkan",
        messages.taskRemoved(before, before.appointment),
      );
    }
    await notifyUser(lawyerId, "tugas_baru", messages.newTask(c, c.appointment));
  }
  const timeChanged =
    start &&
    (!before.appointment ||
      before.appointment.startAt.getTime() !== start.getTime() ||
      before.appointment.durationMin !== durationMin);
  if (timeChanged) {
    const reason = "Jadwal diatur ulang oleh petugas MIZANI.";
    if (!lawyerChanged)
      await notifyUser(lawyerId, "jadwal_diubah", messages.moved(c, c.appointment, reason));
    await notifyUser(c.clientId, "jadwal_diubah", messages.moved(c, c.appointment, reason));
  }
  return c;
}

export async function closeConsultation({ consultationId, status, byUserId }) {
  const c = await prisma.consultation.findUniqueOrThrow({
    where: { id: consultationId },
    include: consultInclude,
  });
  await prisma.$transaction([
    prisma.consultation.update({ where: { id: consultationId }, data: { status, flagged: false } }),
    ...(c.appointment
      ? [
          prisma.appointment.update({
            where: { consultationId },
            data: { status: status === "BATAL" ? "DIBATALKAN" : "SELESAI" },
          }),
        ]
      : []),
    prisma.scheduleLog.create({
      data: { consultationId, action: `status_${status.toLowerCase()}`, detail: status, byUserId },
    }),
  ]);
  if (status === "BATAL") {
    await deleteCalendarEvent(c.appointment?.gcalEventId);
    if (c.assignedToId)
      await notifyUser(c.assignedToId, "jadwal_dibatalkan", messages.cancelled(c));
    await notifyUser(c.clientId, "jadwal_dibatalkan", messages.cancelled(c));
  }
}

// ---------- Slot kosong & jadwal ulang oleh client ----------

export const CLIENT_RESCHEDULE_MIN_HOURS = 24;

export async function availableSlots({
  lawyerId,
  durationMin,
  excludeConsultationId,
  from,
  days = 10,
}) {
  const holidays = await loadHolidays();
  const until = fromWib(addDays(dateKey(from), days), 0);
  const appts = await prisma.appointment.findMany({
    where: {
      lawyerId,
      status: "AKTIF",
      consultationId: excludeConsultationId ? { not: excludeConsultationId } : undefined,
      endAt: { gt: from },
      startAt: { lt: until },
    },
  });
  const busy = appts.map((a) => ({ start: a.startAt, end: a.endAt }));
  return freeSlots({ from, until, duration: durationMin, busy, holidays });
}

export function clientRescheduleState(appointment, now = new Date()) {
  if (!appointment || appointment.status !== "AKTIF")
    return { allowed: false, reason: "Belum ada jadwal aktif." };
  if (appointment.clientRescheduleCount >= 1) {
    return {
      allowed: false,
      reason: "Jadwal ulang lewat sistem hanya bisa 1 kali. Silakan hubungi WhatsApp Official.",
    };
  }
  if (appointment.startAt - now < CLIENT_RESCHEDULE_MIN_HOURS * 3600 * 1000) {
    return {
      allowed: false,
      reason: "Kurang dari 24 jam sebelum jadwal. Silakan hubungi WhatsApp Official.",
    };
  }
  return { allowed: true };
}

export async function clientSlotOptions(consultation) {
  const appt = consultation.appointment;
  const now = new Date();
  const holidays = await loadHolidays();
  const { from } = normalSearchRange(now, holidays);
  return availableSlots({
    lawyerId: appt.lawyerId,
    durationMin: appt.durationMin,
    excludeConsultationId: consultation.id,
    from,
    days: 14,
  });
}

export async function clientReschedule({ consultationId, clientId, start }) {
  const c = await prisma.consultation.findFirst({
    where: { id: consultationId, clientId },
    include: consultInclude,
  });
  if (!c) throw new ScheduleError("Pengajuan tidak ditemukan");
  const state = clientRescheduleState(c.appointment);
  if (!state.allowed) throw new ScheduleError(state.reason);

  const holidays = await loadHolidays();
  const { from } = normalSearchRange(new Date(), holidays);
  const dur = c.appointment.durationMin;
  if (start < from || !fitsWorkingHours(start, dur, holidays))
    throw new ScheduleError("Slot tidak tersedia");

  await prisma.$transaction(async (tx) => {
    await lock(tx);
    const busy = await busyFor(tx, [c.appointment.lawyerId], start, addMinutes(start, dur));
    const others = busy[c.appointment.lawyerId].filter((b) => b.id !== c.appointment.id);
    if (!isFree(start, dur, others))
      throw new ScheduleError("Slot baru saja terisi, silakan pilih slot lain");
    await tx.appointment.update({
      where: { id: c.appointment.id },
      data: {
        startAt: start,
        endAt: addMinutes(start, dur),
        clientRescheduleCount: { increment: 1 },
        reminderSentAt: null,
        reminderLawyerSentAt: null,
        reminderClientSentAt: null,
        reminderAttemptedAt: null,
      },
    });
    await log(tx, c.id, "jadwal_ulang_client", "Client memilih jadwal baru", clientId);
  });

  const updated = await syncCalendar(c.id);
  await notifyUser(
    updated.appointment.lawyerId,
    "jadwal_ulang_client",
    messages.moved(updated, updated.appointment, "Client mengajukan jadwal ulang."),
  );
  await notifyUser(
    c.clientId,
    "jadwal_ulang_client",
    messages.moved(updated, updated.appointment, "Jadwal ulang Anda tersimpan."),
  );
  return updated;
}

// ---------- Pengingat H-1 ----------

export async function sendReminders(now = new Date()) {
  const appts = await prisma.appointment.findMany({
    where: reminderWhere(now),
    select: { id: true },
  });
  let sent = 0;
  for (const a of appts) {
    if (await deliverReminder(prisma, a.id, notifyUser, messages.reminder)) sent++;
  }
  return sent;
}
