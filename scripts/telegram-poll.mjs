// Untuk pengembangan lokal (tanpa URL publik untuk webhook):
// menarik pesan bot lalu meneruskannya ke handler yang sama dengan webhook.
const token = process.env.TELEGRAM_BOT_TOKEN;
const appUrl = process.env.AUTH_URL || "http://localhost:3000";
const secret = process.env.TELEGRAM_WEBHOOK_SECRET;
if (!token) {
  console.error("TELEGRAM_BOT_TOKEN belum diisi di .env");
  process.exit(1);
}

await fetch(`https://api.telegram.org/bot${token}/deleteWebhook`);
console.log("Polling bot Telegram… (Ctrl+C untuk berhenti)");
let offset = 0;
for (;;) {
  try {
    const res = await fetch(
      `https://api.telegram.org/bot${token}/getUpdates?timeout=30&offset=${offset}`,
    );
    const data = await res.json();
    for (const update of data.result || []) {
      offset = update.update_id + 1;
      await fetch(`${appUrl}/api/telegram/webhook`, {
        method: "POST",
        headers: { "content-type": "application/json", "x-telegram-bot-api-secret-token": secret },
        body: JSON.stringify(update),
      });
    }
  } catch (err) {
    console.error(err.message);
    await new Promise((r) => setTimeout(r, 3000));
  }
}
