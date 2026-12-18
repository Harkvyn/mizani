import crypto from "node:crypto";
import { prisma } from "@/lib/db";

const API = "https://api.telegram.org";

export function telegramEnabled() {
  return Boolean(process.env.TELEGRAM_BOT_TOKEN);
}

export async function sendTelegram(chatId, text) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) {
    console.log(`[telegram:nonaktif] → ${chatId}\n${text}\n`);
    return { ok: false, error: "TELEGRAM_BOT_TOKEN belum diisi" };
  }
  try {
    const res = await fetch(`${API}/bot${token}/sendMessage`, {
      method: "POST",
      signal: AbortSignal.timeout(10000),
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        chat_id: chatId,
        text,
        parse_mode: "HTML",
        disable_web_page_preview: true,
      }),
    });
    const data = await res.json();
    return data.ok ? { ok: true } : { ok: false, error: data.description };
  } catch (err) {
    return { ok: false, error: err.message };
  }
}

export async function getLinkUrl(userId) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  let token = user.telegramLinkToken;
  if (!token) {
    token = crypto.randomBytes(12).toString("hex");
    await prisma.user.update({ where: { id: userId }, data: { telegramLinkToken: token } });
  }
  const bot = process.env.TELEGRAM_BOT_USERNAME;
  return bot ? `https://t.me/${bot}?start=${token}` : null;
}

// Dipakai oleh webhook maupun skrip polling lokal
export async function handleUpdate(update) {
  const msg = update.message;
  if (!msg?.text) return;
  const chatId = String(msg.chat.id);
  const [cmd, arg] = msg.text.trim().split(/\s+/);

  if (cmd === "/start" && arg) {
    const user = await prisma.user.findUnique({ where: { telegramLinkToken: arg } });
    if (!user) {
      await sendTelegram(
        chatId,
        "Tautan aktivasi tidak dikenali. Silakan buka ulang dari halaman profil Anda.",
      );
      return;
    }
    await prisma.user.update({ where: { id: user.id }, data: { telegramChatId: chatId } });
    await sendTelegram(
      chatId,
      `Halo ${escapeHtml(user.name || "")}, notifikasi MIZANI sudah aktif.\nAnda akan menerima kabar jadwal dan pengingat H-1 di sini.`,
    );
    return;
  }

  if (cmd === "/stop") {
    await prisma.user.updateMany({
      where: { telegramChatId: chatId },
      data: { telegramChatId: null },
    });
    await sendTelegram(
      chatId,
      "Notifikasi dinonaktifkan. Aktifkan lagi kapan saja dari halaman profil.",
    );
    return;
  }

  await sendTelegram(
    chatId,
    "Bot ini khusus notifikasi MIZANI. Aktivasi dilakukan dari halaman profil di web.",
  );
}

export function escapeHtml(s) {
  return String(s).replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]);
}
