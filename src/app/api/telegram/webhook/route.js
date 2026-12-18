import { handleUpdate } from "@/lib/telegram";

export async function POST(req) {
  const secret = req.headers.get("x-telegram-bot-api-secret-token");
  if (!process.env.TELEGRAM_WEBHOOK_SECRET || secret !== process.env.TELEGRAM_WEBHOOK_SECRET) {
    return new Response("forbidden", { status: 403 });
  }
  try {
    await handleUpdate(await req.json());
  } catch (err) {
    console.error("[telegram] webhook:", err);
  }
  return Response.json({ ok: true });
}
