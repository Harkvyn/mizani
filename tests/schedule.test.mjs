import { test } from "node:test";
import assert from "node:assert/strict";
import {
  planAppointment,
  findFreeSlot,
  isWorkingTime,
  nthWorkingDayAfter,
  fitsWorkingHours,
  pickLeastLoaded,
} from "../src/lib/schedule.js";
import { fromWib, addMinutes, formatTime, dateKey } from "../src/lib/time.js";

const noHolidays = new Set();
const at = (key, hh, mm = 0) => fromWib(key, hh * 60 + mm);
const appt = (id, start, dur = 30, bumpable = true) => ({
  id,
  start,
  end: addMinutes(start, dur),
  bumpable,
});
const wib = (d) => `${dateKey(d)} ${formatTime(d)}`;

// 2026-10-13 adalah Selasa
const TUE = "2026-10-13";

test("hari kerja melewati akhir pekan dan hari libur", () => {
  assert.equal(nthWorkingDayAfter("2026-10-16", 1, noHolidays), "2026-10-19"); // Jumat → Senin
  assert.equal(nthWorkingDayAfter(TUE, 1, new Set(["2026-10-14"])), "2026-10-15");
});

test("jam istirahat 11–13 bukan jam kerja", () => {
  assert.equal(isWorkingTime(at(TUE, 10, 30), noHolidays), true);
  assert.equal(isWorkingTime(at(TUE, 11, 30), noHolidays), false);
  assert.equal(isWorkingTime(at(TUE, 13, 0), noHolidays), true);
  assert.equal(isWorkingTime(at(TUE, 17, 0), noHolidays), false);
});

test("sesi 2 jam tidak boleh menyeberang jam istirahat", () => {
  assert.equal(fitsWorkingHours(at(TUE, 9), 120, noHolidays), true);
  assert.equal(fitsWorkingHours(at(TUE, 10), 120, noHolidays), false);
  const slot = findFreeSlot({
    from: at(TUE, 9, 30),
    until: at(TUE, 17),
    duration: 120,
    busy: [],
    holidays: noHolidays,
  });
  assert.equal(wib(slot), `${TUE} 13.00`);
});

test("normal: mulai hari kerja berikutnya, pilih advokat paling longgar", () => {
  const now = at(TUE, 10);
  const plan = planAppointment({
    urgency: "NORMAL",
    now,
    holidays: noHolidays,
    candidates: [
      { id: "a", name: "A", load: 3, busy: [] },
      { id: "b", name: "B", load: 1, busy: [appt("x", at("2026-10-14", 9))] },
    ],
  });
  assert.equal(plan.lawyerId, "b");
  assert.equal(wib(plan.start), "2026-10-14 09.30");
  assert.equal(plan.flagged, false);
});

test("normal: beban sama → slot paling cepat", () => {
  const plan = planAppointment({
    urgency: "NORMAL",
    now: at(TUE, 10),
    holidays: noHolidays,
    candidates: [
      { id: "a", name: "A", load: 2, busy: [appt("x", at("2026-10-14", 9))] },
      { id: "b", name: "B", load: 2, busy: [] },
    ],
  });
  assert.equal(plan.lawyerId, "b");
  assert.equal(wib(plan.start), "2026-10-14 09.00");
});

test("mendesak: slot tercepat minimal 1 jam dari sekarang", () => {
  const plan = planAppointment({
    urgency: "MENDESAK",
    now: at(TUE, 9, 10),
    holidays: noHolidays,
    candidates: [
      { id: "a", name: "A", load: 0, busy: [] },
      { id: "b", name: "B", load: 9, busy: [] },
    ],
  });
  assert.equal(wib(plan.start), `${TUE} 10.30`);
  assert.equal(plan.lawyerId, "a");
});

test("mendesak saat kalender penuh: geser satu konsultasi normal", () => {
  const busy = [];
  for (const key of [TUE, "2026-10-14"]) {
    for (const [s, e] of [
      [9, 11],
      [13, 17],
    ]) {
      for (let m = s * 60; m < e * 60; m += 30) busy.push(appt(`${key}-${m}`, fromWib(key, m)));
    }
  }
  const plan = planAppointment({
    urgency: "MENDESAK",
    now: at(TUE, 9),
    holidays: noHolidays,
    candidates: [{ id: "a", name: "A", load: 20, busy }],
  });
  assert.equal(plan.lawyerId, "a");
  assert.equal(wib(plan.start), `${TUE} 10.00`);
  assert.ok(plan.bump);
  assert.equal(plan.bump.appointmentId, `${TUE}-600`);
  assert.equal(wib(plan.bump.newStart), "2026-10-15 09.00");
});

test("mendesak: konsultasi yang sudah pernah digeser tidak digeser lagi", () => {
  const busy = [];
  for (const key of [TUE, "2026-10-14"]) {
    for (const [s, e] of [
      [9, 11],
      [13, 17],
    ]) {
      for (let m = s * 60; m < e * 60; m += 30)
        busy.push(appt(`${key}-${m}`, fromWib(key, m), 30, false));
    }
  }
  const plan = planAppointment({
    urgency: "MENDESAK",
    now: at(TUE, 9),
    holidays: noHolidays,
    candidates: [{ id: "a", name: "A", load: 20, busy }],
  });
  assert.equal(plan.bump, null);
  assert.equal(plan.flagged, true);
  assert.equal(wib(plan.start), "2026-10-15 09.00");
});

test("tanpa advokat untuk bidang tersebut → ditandai untuk admin", () => {
  const plan = planAppointment({
    urgency: "NORMAL",
    now: at(TUE, 9),
    holidays: noHolidays,
    candidates: [],
  });
  assert.equal(plan.lawyerId, null);
  assert.equal(plan.flagged, true);
});

test("WhatsApp: pilih beban paling sedikit", () => {
  assert.equal(
    pickLeastLoaded([
      { id: "a", name: "A", load: 2 },
      { id: "b", name: "B", load: 0 },
    ]),
    "b",
  );
});
