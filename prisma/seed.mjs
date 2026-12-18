// Data awal: 8 bidang, akun demo (hanya untuk pengembangan), hari libur tanggal tetap.
import { PrismaClient } from "@prisma/client";
import { PRACTICE_AREAS } from "../src/lib/config.js";

const prisma = new PrismaClient();

const DEMO_USERS = [
  { email: "agung@mizani.test", name: "Agung Muji Restiyono", role: "ADVOKAT", areas: [1, 2, 4, 5] },
  { email: "sari@mizani.test", name: "Sari Wulandari", role: "ADVOKAT", areas: [3, 6, 7, 8] },
  { email: "bima@mizani.test", name: "Bima Prasetyo", role: "ADVOKAT", areas: [1, 4, 5, 7, 8] },
  { email: "staff@mizani.test", name: "Rina (Staff)", role: "STAFF" },
  { email: "keuangan@mizani.test", name: "Dewi (Keuangan)", role: "KEUANGAN" },
];

// Hanya libur bertanggal tetap. Libur keagamaan & cuti bersama diisi Admin di Pengaturan.
const FIXED_HOLIDAYS = [
  ["01-01", "Tahun Baru Masehi"],
  ["05-01", "Hari Buruh Internasional"],
  ["06-01", "Hari Lahir Pancasila"],
  ["08-17", "Hari Kemerdekaan RI"],
  ["12-25", "Hari Raya Natal"],
];

async function main() {
  for (const a of PRACTICE_AREAS) {
    await prisma.practiceArea.upsert({
      where: { id: a.id },
      update: { name: a.name, slug: a.slug, sortOrder: a.id },
      create: { id: a.id, name: a.name, slug: a.slug, sortOrder: a.id },
    });
  }

  if (process.env.NODE_ENV !== "production") {
    for (const u of DEMO_USERS) {
      const user = await prisma.user.upsert({
        where: { email: u.email },
        update: {},
        create: { email: u.email, name: u.name, role: u.role },
      });
      for (const areaId of u.areas || []) {
        await prisma.lawyerArea.upsert({
          where: { userId_areaId: { userId: user.id, areaId } },
          update: {},
          create: { userId: user.id, areaId },
        });
      }
    }
  }

  // Admin pemilik dari .env (ADMIN_EMAILS + SEED_ADMIN_NAME), berlaku juga di produksi
  const adminEmails = (process.env.ADMIN_EMAILS || "").split(",").map((e) => e.trim().toLowerCase()).filter(Boolean);
  for (const [i, email] of adminEmails.entries()) {
    await prisma.user.upsert({
      where: { email },
      update: { role: "ADMIN", active: true },
      create: { email, name: i === 0 && process.env.SEED_ADMIN_NAME ? process.env.SEED_ADMIN_NAME : email.split("@")[0], role: "ADMIN" },
    });
  }

  const year = new Date().getFullYear();
  for (const y of [year, year + 1]) {
    for (const [md, name] of FIXED_HOLIDAYS) {
      const date = new Date(`${y}-${md}T00:00:00Z`);
      await prisma.holiday.upsert({ where: { date }, update: {}, create: { date, name } });
    }
  }
  console.log("Seed selesai.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
