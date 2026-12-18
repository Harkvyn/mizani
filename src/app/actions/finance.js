"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { requireStaff } from "@/lib/session";
import { parseRupiah } from "@/lib/money";
import { audit, changeReason, lockResource } from "@/lib/audit";
import { keyToDbDate } from "@/lib/time";

export async function addExpenseAction(fd) {
  const user = await requireStaff(["ADMIN", "KEUANGAN"]);
  const kind = String(fd.get("kind"));
  const entity = String(fd.get("entity"));
  const date = String(fd.get("date") || "");
  const note = String(fd.get("note") || "").trim();
  const amount = parseRupiah(fd.get("amount"));
  const caseId = String(fd.get("caseId") || "") || null;
  const lawyerId = String(fd.get("lawyerId") || "") || null;

  if (!["OPERASIONAL", "BIAYA_PERKARA", "FEE_ADVOKAT"].includes(kind))
    return { error: "Jenis tidak valid" };
  if (!["PAHAM", "MIZANI", "AMP"].includes(entity)) return { error: "Pilih entitas" };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return { error: "Isi tanggal" };
  if (!amount || amount <= 0n) return { error: "Nominal tidak valid" };
  if (note.length < 2) return { error: "Isi keterangan" };
  if (kind === "BIAYA_PERKARA" && !caseId)
    return { error: "Biaya perkara harus dikaitkan ke perkara" };
  if (kind === "FEE_ADVOKAT" && !lawyerId) return { error: "Pilih advokat penerima fee" };

  await prisma.$transaction(async (tx) => {
    const expense = await tx.expense.create({
      data: {
        kind,
        entity,
        date: keyToDbDate(date),
        note: note.slice(0, 300),
        amount,
        caseId: kind === "OPERASIONAL" ? null : caseId,
        lawyerId: kind === "FEE_ADVOKAT" ? lawyerId : null,
        createdById: user.id,
      },
    });
    await audit(tx, user, "Expense", expense.id, "CREATE", null, expense, note, expense.caseId);
  });
  revalidatePath("/panel/keuangan", "layout");
  return { ok: "Pengeluaran dicatat." };
}

export async function deleteExpenseAction(fd) {
  const user = await requireStaff(["ADMIN", "KEUANGAN"]);
  const id = String(fd.get("expenseId"));
  const reason = changeReason(fd);
  if (!reason) return { error: "Isi alasan pengarsipan (5–1000 karakter)" };
  await prisma.$transaction(async (tx) => {
    await lockResource(tx, `expense:${id}`);
    const before = await tx.expense.findUniqueOrThrow({ where: { id } });
    if (before.archivedAt) return;
    const after = await tx.expense.update({ where: { id }, data: { archivedAt: new Date() } });
    await audit(tx, user, "Expense", id, "ARCHIVE", before, after, reason, before.caseId);
  });
  revalidatePath("/panel/keuangan", "layout");
  return { ok: "Pengeluaran diarsipkan. Riwayat tetap tersimpan." };
}
