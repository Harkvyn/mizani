import { prisma } from "@/lib/db";
import { sendTelegram, escapeHtml as e } from "@/lib/telegram";
import { CHANNEL_LABEL, URGENCY_LABEL, OFFICE } from "@/lib/config";
import { formatRange } from "@/lib/time";

const APP_URL = () => process.env.AUTH_URL || "http://localhost:3000";

export async function notifyUser(userId, event, text) {
  if (!userId) return { ok: false, error: "Penerima tidak tersedia" };
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user || !user.active) return { ok: false, error: "Penerima tidak aktif" };
  let result = { ok: false, error: "Telegram belum diaktifkan" };
  if (user.telegramChatId) result = await sendTelegram(user.telegramChatId, text);
  await prisma.notificationLog.create({
    data: { userId, event, message: text, ok: result.ok, error: result.error ?? null },
  });
  return result;
}

function when(appt) {
  return appt ? formatRange(appt.startAt, appt.endAt) : "Tanpa slot (antrean WhatsApp)";
}

function place(c, appt) {
  if (c.channel === "MEET")
    return appt?.meetLink ? `Link Meet: ${appt.meetLink}` : "Link Meet menyusul";
  if (c.channel === "TATAP_MUKA") return `Lokasi: ${OFFICE.address}`;
  return `Hubungi client via WhatsApp: ${e(c.contactPhone)}`;
}

export const messages = {
  newTask: (c, appt) =>
    [
      `<b>📋 Tugas baru · ${c.code}</b>`,
      `Bidang: ${e(c.area.name)}`,
      `Urgensi: ${URGENCY_LABEL[c.urgency]}`,
      `Jadwal: ${when(appt)}`,
      `Metode: ${CHANNEL_LABEL[c.channel]}`,
      `Client: ${e(c.contactName)} · ${e(c.contactPhone)} · ${e(c.contactCity)}`,
      place(c, appt),
      "",
      `${APP_URL()}/panel/konsultasi/${c.id}`,
    ].join("\n"),

  taskRemoved: (c, appt) =>
    [
      `<b>❎ Tugas dibatalkan · ${c.code}</b>`,
      `Konsultasi ${e(c.contactName)} sudah dialihkan ke advokat lain.`,
      appt ? `Jadwal ${when(appt)} dilepas dari kalendermu.` : "",
    ]
      .filter(Boolean)
      .join("\n"),

  moved: (c, appt, reason) =>
    [
      `<b>🔁 Jadwal berubah · ${c.code}</b>`,
      reason,
      `Jadwal baru: ${when(appt)}`,
      `Metode: ${CHANNEL_LABEL[c.channel]}`,
      place(c, appt),
    ].join("\n"),

  cancelled: (c) =>
    [`<b>Jadwal dibatalkan · ${c.code}</b>`, `Konsultasi ${e(c.contactName)} dibatalkan.`].join(
      "\n",
    ),

  clientScheduled: (c, appt) =>
    [
      `<b>Pengajuan diterima · ${c.code}</b>`,
      `Bidang: ${e(c.area.name)}`,
      appt ? `Jadwal: ${when(appt)}` : "Tim MIZANI akan menghubungi Anda melalui WhatsApp.",
      `Metode: ${CHANNEL_LABEL[c.channel]}`,
      appt ? place(c, appt) : "",
    ]
      .filter(Boolean)
      .join("\n"),

  reminder: (c, appt, forClient) =>
    [
      `<b>⏰ Pengingat besok · ${c.code}</b>`,
      forClient
        ? "Anda memiliki jadwal konsultasi dengan MIZANI."
        : `Konsultasi dengan ${e(c.contactName)}.`,
      `Jadwal: ${when(appt)}`,
      `Metode: ${CHANNEL_LABEL[c.channel]}`,
      place(c, appt),
    ].join("\n"),

  emergency: (c) =>
    [
      `<b>🚨 DARURAT PIDANA · ${c.code}</b>`,
      "Pengajuan mendesak masuk di luar jam kerja.",
      `Client: ${e(c.contactName)} · ${e(c.contactPhone)} · ${e(c.contactCity)}`,
      `Ringkasan: ${e(c.summary.slice(0, 300))}`,
      "",
      `${APP_URL()}/panel/konsultasi/${c.id}`,
    ].join("\n"),

  paymentSubmitted: (p, caseCode) =>
    [
      `<b>💳 Bukti transfer baru · ${caseCode}</b>`,
      `Nominal: Rp${Number(p.amount).toLocaleString("id-ID")}`,
      "Menunggu verifikasi.",
    ].join("\n"),
};
