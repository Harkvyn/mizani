"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/session";
import { clientReschedule, ScheduleError } from "@/lib/scheduler";

export async function clientRescheduleAction(formData) {
  const user = await requireUser();
  const consultationId = String(formData.get("consultationId"));
  const startIso = String(formData.get("start") || "");
  const start = new Date(startIso);
  if (!startIso || Number.isNaN(start.getTime())) return { error: "Pilih salah satu slot." };
  try {
    await clientReschedule({ consultationId, clientId: user.id, start });
  } catch (err) {
    if (err instanceof ScheduleError) return { error: err.message };
    throw err;
  }
  revalidatePath(`/akun/konsultasi/${consultationId}`);
  revalidatePath("/akun");
  return { ok: "Jadwal baru tersimpan. Advokat sudah diberi tahu." };
}
