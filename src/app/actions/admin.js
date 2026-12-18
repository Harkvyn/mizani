"use server";

import { revalidatePath } from "next/cache";
import { audit, changeReason, lockResource } from "@/lib/audit";
import { prisma } from "@/lib/db";
import { requireStaff, requireUser } from "@/lib/session";
import { keyToDbDate, weekStart } from "@/lib/time";
import { disconnectGoogle } from "@/lib/google";

const ROLES = ["ADMIN", "ADVOKAT", "STAFF", "KEUANGAN", "CLIENT"];

export async function updateUserAction(fd) {
  const admin = await requireStaff(["ADMIN"]);
  const id = String(fd.get("userId"));
  const role = String(fd.get("role"));
  const active = fd.get("active") === "on";
  if (!ROLES.includes(role)) return { error: "Role tidak valid" };
  if (id === admin.id && (role !== "ADMIN" || !active)) {
    return { error: "Anda tidak bisa menurunkan role atau menonaktifkan akun sendiri" };
  }
  const areaIds = fd
    .getAll("areas")
    .map(Number)
    .filter((n) => n >= 1 && n <= 8);
  const reason = changeReason(fd);
  if (!reason) return { error: "Isi alasan perubahan akses (5–1000 karakter)" };
  await prisma.$transaction(async (tx) => {
    await lockResource(tx, "admin:roles");
    const before = await tx.user.findUniqueOrThrow({
      where: { id },
      select: { id: true, name: true, email: true, role: true, active: true, areas: true },
    });
    await tx.user.update({ where: { id }, data: { role, active } });
    await tx.lawyerArea.deleteMany({ where: { userId: id } });
    if (role === "ADVOKAT")
      await tx.lawyerArea.createMany({
        data: [...new Set(areaIds)].map((areaId) => ({ userId: id, areaId })),
      });
    const after = await tx.user.findUniqueOrThrow({
      where: { id },
      select: { id: true, name: true, email: true, role: true, active: true, areas: true },
    });
    await audit(tx, admin, "User", id, "ACCESS_CHANGE", before, after, reason);
  });
  revalidatePath("/panel/pengguna");
  return { ok: "Tersimpan." };
}

export async function addHolidayAction(fd) {
  await requireStaff(["ADMIN"]);
  const date = String(fd.get("date") || "");
  const name = String(fd.get("name") || "").trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !name)
    return { error: "Isi tanggal dan nama hari libur" };
  await prisma.holiday.upsert({
    where: { date: keyToDbDate(date) },
    update: { name },
    create: { date: keyToDbDate(date), name },
  });
  revalidatePath("/panel/pengaturan");
  return { ok: "Hari libur ditambahkan. Jadwal otomatis tidak akan memakai tanggal ini." };
}

export async function deleteHolidayAction(fd) {
  await requireStaff(["ADMIN"]);
  const date = String(fd.get("date"));
  await prisma.holiday.deleteMany({ where: { date: keyToDbDate(date) } });
  revalidatePath("/panel/pengaturan");
}

export async function setDutyAction(fd) {
  await requireStaff(["ADMIN"]);
  const date = String(fd.get("week") || "");
  const userId = String(fd.get("userId") || "");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return { error: "Pilih tanggal" };
  const ws = keyToDbDate(weekStart(date));
  if (!userId) {
    await prisma.dutyRoster.deleteMany({ where: { weekStart: ws } });
  } else {
    await prisma.dutyRoster.upsert({
      where: { weekStart: ws },
      update: { userId },
      create: { weekStart: ws, userId },
    });
  }
  revalidatePath("/panel/pengaturan");
  return { ok: "Jadwal piket tersimpan." };
}

export async function disconnectGoogleAction() {
  await requireStaff(["ADMIN"]);
  await disconnectGoogle();
  revalidatePath("/panel/pengaturan");
}

export async function setTelegramWebhookAction() {
  await requireStaff(["ADMIN"]);
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const base = process.env.AUTH_URL || "";
  if (!token) return { error: "TELEGRAM_BOT_TOKEN belum diisi" };
  if (!base.startsWith("https://")) {
    return {
      error:
        "Webhook butuh alamat HTTPS publik. Saat pengembangan lokal, jalankan: npm run telegram:poll",
    };
  }
  const res = await fetch(`https://api.telegram.org/bot${token}/setWebhook`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      url: `${base}/api/telegram/webhook`,
      secret_token: process.env.TELEGRAM_WEBHOOK_SECRET,
    }),
  });
  const data = await res.json();
  return data.ok ? { ok: "Webhook terpasang." } : { error: data.description };
}

export async function saveBankInfoAction(fd) {
  await requireStaff(["ADMIN"]);
  const value = String(fd.get("bankInfo") || "")
    .trim()
    .slice(0, 1000);
  await prisma.setting.upsert({
    where: { key: "rekening_pembayaran" },
    update: { value },
    create: { key: "rekening_pembayaran", value },
  });
  revalidatePath("/panel/pengaturan");
  return { ok: "Rekening pembayaran tersimpan. Akan tercetak di setiap tagihan." };
}

export async function updateProfileAction(fd) {
  const user = await requireUser();
  const name = String(fd.get("name") || "").trim();
  const phone = String(fd.get("phone") || "").trim();
  if (name.length < 2) return { error: "Nama minimal 2 karakter" };
  await prisma.user.update({ where: { id: user.id }, data: { name, phone: phone || null } });
  revalidatePath("/panel/profil");
  return { ok: "Profil tersimpan." };
}
