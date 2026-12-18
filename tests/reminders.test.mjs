import { test } from "node:test";
import assert from "node:assert/strict";
import { deliverReminder, reminderWhere } from "../src/lib/reminders.js";

function fixture() {
  const row = {
    id: "a",
    status: "AKTIF",
    lawyerId: "lawyer",
    startAt: new Date(Date.now() + 86400000),
    consultation: { clientId: "client" },
  };
  const tx = {
    $queryRaw: async () => [{ locked: true }],
    appointment: {
      findUnique: async () => ({ ...row }),
      updateMany: async ({ data }) => {
        Object.assign(row, data);
        return { count: 1 };
      },
    },
  };
  return { row, db: { $transaction: (fn) => fn(tx) } };
}
test("pengingat gagal tidak ditandai terkirim dan dapat dicoba ulang", async () => {
  const { row, db } = fixture();
  assert.equal(
    await deliverReminder(
      db,
      row.id,
      async () => ({ ok: false }),
      () => "test",
    ),
    false,
  );
  assert.equal(row.reminderSentAt, undefined);
  assert.equal(
    await deliverReminder(
      db,
      row.id,
      async () => ({ ok: true }),
      () => "test",
    ),
    true,
  );
  assert.ok(row.reminderSentAt);
});
test("retry parsial tidak mengulang notifikasi ke penerima yang sudah berhasil", async () => {
  const { row, db } = fixture();
  const calls = [];
  const notify = async (id) => {
    calls.push(id);
    return { ok: id === "lawyer" };
  };
  assert.equal(await deliverReminder(db, row.id, notify, () => "test"), false);
  assert.ok(row.reminderLawyerSentAt);
  assert.equal(row.reminderSentAt, undefined);
  await deliverReminder(
    db,
    row.id,
    async (id) => {
      calls.push(id);
      return { ok: true };
    },
    () => "test",
  );
  assert.deepEqual(calls, ["lawyer", "client", "client"]);
  assert.ok(row.reminderSentAt);
});
test("exception dan hasil kosong tidak dianggap berhasil", async () => {
  const { row, db } = fixture();
  assert.equal(
    await deliverReminder(
      db,
      row.id,
      async (id) => {
        if (id === "lawyer") throw new Error("offline");
      },
      () => "test",
    ),
    false,
  );
  assert.equal(row.reminderSentAt, undefined);
});

test("kandidat retry mencakup kegagalan hari ini yang jadwalnya belum lewat", () => {
  const now = new Date("2026-10-27T03:00:00Z");
  const where = reminderWhere(now);
  assert.equal(where.reminderSentAt, null);
  assert.deepEqual(where.OR[1], {
    reminderAttemptedAt: { not: null },
    startAt: { gt: now, lt: new Date("2026-10-27T17:00:00Z") },
  });
});
