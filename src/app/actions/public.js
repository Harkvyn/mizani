"use server";

import { previewSlot } from "@/lib/scheduler";
import { formatDate, formatTime } from "@/lib/time";
import { hit, clientIp } from "@/lib/rate-limit";

export async function previewSlotAction({ areaId, urgency }) {
  if (!hit(`preview:${await clientIp()}`, 40, 60_000))
    return { error: "Terlalu banyak permintaan, coba lagi sebentar." };
  const id = Number(areaId);
  if (!Number.isInteger(id) || id < 1 || id > 8) return { error: "Bidang tidak valid" };
  if (!["NORMAL", "MENDESAK"].includes(urgency)) return { error: "Urgensi tidak valid" };
  const p = await previewSlot({ areaId: id, urgency });
  if (!p) return { error: "Bidang tidak ditemukan" };
  return {
    areaName: p.areaName,
    lawyerCount: p.lawyerCount,
    emergencyDuty: p.emergencyDuty,
    day: p.start ? formatDate(p.start) : null,
    time: p.start ? `${formatTime(p.start)} WIB` : null,
  };
}
