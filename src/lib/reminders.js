import { addDays, dateKey, fromWib } from "./time.js";

export function reminderWhere(now) {
  const tomorrow = addDays(dateKey(now), 1);
  return {
    status: "AKTIF",
    reminderSentAt: null,
    OR: [
      { startAt: { gte: fromWib(tomorrow, 0), lt: fromWib(addDays(tomorrow, 1), 0) } },
      { reminderAttemptedAt: { not: null }, startAt: { gt: now, lt: fromWib(tomorrow, 0) } },
    ],
  };
}

// Setiap penerima memiliki tanda berhasil sendiri; kegagalan tetap dipilih ulang.
export async function deliverReminder(db, id, notify, message) {
  return db.$transaction(
    async (tx) => {
      const [lock] =
        await tx.$queryRaw`SELECT pg_try_advisory_xact_lock(hashtextextended(${`reminder:${id}`}, 0)) AS locked`;
      if (!lock.locked) return false;
      const a = await tx.appointment.findUnique({
        where: { id },
        include: { consultation: { include: { area: true } } },
      });
      if (!a || a.status !== "AKTIF" || a.reminderSentAt || a.startAt <= new Date()) return false;
      const recipients = [
        ["reminderLawyerSentAt", a.lawyerId, false],
        ["reminderClientSentAt", a.consultation.clientId, true],
      ];
      const data = { reminderAttemptedAt: new Date() };
      for (const [field, userId, client] of recipients) {
        if (a[field]) continue;
        try {
          const result = await notify(userId, "pengingat_h1", message(a.consultation, a, client));
          if (result?.ok === true) data[field] = new Date();
        } catch {
          /* kegagalan transport/log tidak boleh dianggap terkirim */
        }
      }
      const complete = recipients.every(([field]) => a[field] || data[field]);
      if (complete) data.reminderSentAt = new Date();
      const updated = await tx.appointment.updateMany({
        where: {
          id,
          status: "AKTIF",
          startAt: a.startAt,
          lawyerId: a.lawyerId,
          consultation: { clientId: a.consultation.clientId },
          reminderSentAt: null,
        },
        data,
      });
      return complete && updated.count === 1;
    },
    { timeout: 35000 },
  );
}
