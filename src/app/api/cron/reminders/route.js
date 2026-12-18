import { sendReminders } from "@/lib/scheduler";

// Cadangan untuk cron eksternal; cron internal ada di src/instrumentation.js
export async function POST(req) {
  if (
    !process.env.CRON_SECRET ||
    req.headers.get("authorization") !== `Bearer ${process.env.CRON_SECRET}`
  ) {
    return new Response("forbidden", { status: 403 });
  }
  const sent = await sendReminders();
  return Response.json({ sent });
}
