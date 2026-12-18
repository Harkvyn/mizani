// Aturan kalender murni (tanpa database) supaya mudah diuji.
import { addDays, addMinutes, dateKey, dayOfWeek, fromWib, wibParts } from "./time.js";

// Menit sejak 00.00 WIB: 09.00–11.00 dan 13.00–17.00
export const WINDOWS = [
  [9 * 60, 11 * 60],
  [13 * 60, 17 * 60],
];
export const SLOT_STEP = 30;
export const DEFAULT_DURATION = 30;
export const URGENT_LEAD_MIN = 60;
export const NORMAL_TARGET_DAYS = 2;
export const SEARCH_HORIZON_DAYS = 45;
export const LOAD_WINDOW_DAYS = 5;

export function isWorkingDay(key, holidays) {
  const dow = dayOfWeek(key);
  return dow >= 1 && dow <= 5 && !holidays.has(key);
}

export function isWorkingTime(date, holidays) {
  const key = dateKey(date);
  if (!isWorkingDay(key, holidays)) return false;
  const { minutes } = wibParts(date);
  return WINDOWS.some(([s, e]) => minutes >= s && minutes < e);
}

// Hari kerja ke-n setelah tanggal `key` (n=1 → hari kerja berikutnya)
export function nthWorkingDayAfter(key, n, holidays) {
  let cur = key;
  let count = 0;
  while (count < n) {
    cur = addDays(cur, 1);
    if (isWorkingDay(cur, holidays)) count++;
  }
  return cur;
}

export function endOfWorkingDay(key) {
  return fromWib(key, WINDOWS[WINDOWS.length - 1][1]);
}

export function roundUpToSlot(date) {
  const step = SLOT_STEP * 60000;
  return new Date(Math.ceil(date.getTime() / step) * step);
}

export function overlaps(aStart, aEnd, bStart, bEnd) {
  return aStart < bEnd && bStart < aEnd;
}

// Semua awal slot valid antara `from` dan `until` yang muat untuk `duration`
export function* slotStarts(from, until, duration, holidays) {
  let key = dateKey(from);
  const lastKey = dateKey(until);
  while (key <= lastKey) {
    if (isWorkingDay(key, holidays)) {
      for (const [ws, we] of WINDOWS) {
        for (let t = ws; t + duration <= we; t += SLOT_STEP) {
          const start = fromWib(key, t);
          if (start < from) continue;
          if (start >= until) return;
          yield start;
        }
      }
    }
    key = addDays(key, 1);
  }
}

export function isFree(start, duration, busy) {
  const end = addMinutes(start, duration);
  return !busy.some((b) => overlaps(start, end, b.start, b.end));
}

export function findFreeSlot({ from, until, duration, busy, holidays }) {
  for (const start of slotStarts(from, until, duration, holidays)) {
    if (isFree(start, duration, busy)) return start;
  }
  return null;
}

export function freeSlots({ from, until, duration, busy, holidays, limit = 200 }) {
  const out = [];
  for (const start of slotStarts(from, until, duration, holidays)) {
    if (isFree(start, duration, busy)) out.push(start);
    if (out.length >= limit) break;
  }
  return out;
}

// Slot harus berada utuh di dalam jam kerja hari kerja
export function fitsWorkingHours(start, duration, holidays) {
  const key = dateKey(start);
  if (!isWorkingDay(key, holidays)) return false;
  const { minutes } = wibParts(start);
  return WINDOWS.some(([s, e]) => minutes >= s && minutes + duration <= e);
}

export function normalSearchRange(now, holidays) {
  const today = dateKey(now);
  const firstDay = nthWorkingDayAfter(today, 1, holidays);
  return {
    from: fromWib(firstDay, WINDOWS[0][0]),
    target: endOfWorkingDay(nthWorkingDayAfter(today, NORMAL_TARGET_DAYS, holidays)),
    until: endOfWorkingDay(addDays(firstDay, SEARCH_HORIZON_DAYS)),
  };
}

export function urgentSearchRange(now, holidays) {
  const today = dateKey(now);
  return {
    from: roundUpToSlot(addMinutes(now, URGENT_LEAD_MIN)),
    target: endOfWorkingDay(nthWorkingDayAfter(today, 1, holidays)),
    until: endOfWorkingDay(addDays(today, SEARCH_HORIZON_DAYS)),
  };
}

export function loadWindowEnd(now, holidays) {
  return endOfWorkingDay(nthWorkingDayAfter(dateKey(now), LOAD_WINDOW_DAYS, holidays));
}

/**
 * Menentukan advokat & slot untuk pengajuan baru.
 *
 * candidates: [{ id, name, load, busy: [{ id, start, end, bumpable }] }]
 * Hasil: { lawyerId, start, flagged, flagReason, bump: { appointmentId, newStart } | null }
 */
export function planAppointment({
  urgency,
  candidates,
  holidays,
  now,
  duration = DEFAULT_DURATION,
}) {
  if (candidates.length === 0) {
    return {
      lawyerId: null,
      start: null,
      flagged: true,
      flagReason: "Tidak ada advokat untuk bidang ini",
      bump: null,
    };
  }

  if (urgency === "NORMAL") {
    const { from, target, until } = normalSearchRange(now, holidays);
    const options = candidates
      .map((c) => ({ c, start: findFreeSlot({ from, until, duration, busy: c.busy, holidays }) }))
      .filter((o) => o.start);
    if (options.length === 0) {
      return {
        lawyerId: null,
        start: null,
        flagged: true,
        flagReason: "Kalender penuh",
        bump: null,
      };
    }
    options.sort((a, b) => a.c.load - b.c.load || a.start - b.start);
    const best = options[0];
    const late = best.start > target;
    return {
      lawyerId: best.c.id,
      start: best.start,
      flagged: late,
      flagReason: late ? "Melewati target 2 hari kerja" : null,
      bump: null,
    };
  }

  // Mendesak: yang paling cepat, bukan yang paling longgar
  const { from, target, until } = urgentSearchRange(now, holidays);
  const fast = candidates
    .map((c) => ({
      c,
      start: findFreeSlot({ from, until: target, duration, busy: c.busy, holidays }),
    }))
    .filter((o) => o.start)
    .sort((a, b) => a.start - b.start || a.c.load - b.c.load);
  if (fast.length > 0) {
    return {
      lawyerId: fast[0].c.id,
      start: fast[0].start,
      flagged: false,
      flagReason: null,
      bump: null,
    };
  }

  // Ambil alih slot konsultasi normal yang belum pernah digeser
  const bumpables = candidates
    .flatMap((c) =>
      c.busy
        .filter((b) => b.bumpable && b.start >= from && b.start < target)
        .map((b) => ({ c, b })),
    )
    .sort((x, y) => x.b.start - y.b.start);

  for (const { c, b } of bumpables) {
    const urgentStart = b.start;
    const urgentEnd = addMinutes(urgentStart, duration);
    if (!fitsWorkingHours(urgentStart, duration, holidays)) continue;
    const others = c.busy.filter(
      (x) => x.id !== b.id && overlaps(urgentStart, urgentEnd, x.start, x.end),
    );
    if (others.length > 0) continue;

    const bumpedDuration = Math.round((b.end - b.start) / 60000);
    const busyAfter = [
      ...c.busy.filter((x) => x.id !== b.id),
      { start: urgentStart, end: urgentEnd },
    ];
    const newStart = findFreeSlot({
      from: urgentEnd,
      until,
      duration: bumpedDuration,
      busy: busyAfter,
      holidays,
    });
    if (!newStart) continue;
    return {
      lawyerId: c.id,
      start: urgentStart,
      flagged: false,
      flagReason: null,
      bump: { appointmentId: b.id, newStart },
    };
  }

  const late = candidates
    .map((c) => ({ c, start: findFreeSlot({ from, until, duration, busy: c.busy, holidays }) }))
    .filter((o) => o.start)
    .sort((a, b) => a.start - b.start);
  if (late.length === 0) {
    return { lawyerId: null, start: null, flagged: true, flagReason: "Kalender penuh", bump: null };
  }
  return {
    lawyerId: late[0].c.id,
    start: late[0].start,
    flagged: true,
    flagReason: "Mendesak, tapi tidak ada slot sampai hari kerja berikutnya",
    bump: null,
  };
}

// Pengajuan via WhatsApp tidak memakai slot: pilih yang paling longgar
export function pickLeastLoaded(candidates) {
  if (candidates.length === 0) return null;
  return [...candidates].sort((a, b) => a.load - b.load || a.name.localeCompare(b.name))[0].id;
}
