// Pengingat H-1 mulai 08.00 WIB, retry tiap 15 menit sampai 23.45 WIB.
import cron from "node-cron";
import { sendReminders } from "@/lib/scheduler";

if (process.env.INTERNAL_CRON_ENABLED !== "false")
  cron.schedule(
    "*/15 8-23 * * *",
    async () => {
      try {
        const n = await sendReminders();
        console.log(`[cron] pengingat H-1 terkirim: ${n}`);
      } catch (err) {
        console.error("[cron] pengingat gagal:", err);
      }
    },
    { timezone: "Asia/Jakarta", noOverlap: true },
  );
