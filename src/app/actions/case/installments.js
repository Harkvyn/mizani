"use server";

import { prisma } from "@/lib/db";
import { requireStaff } from "@/lib/session";
import { parseRupiah } from "@/lib/money";
import { recomputeInvoice } from "@/lib/billing";
import { audit, changeReason, lockResource } from "@/lib/audit";
import { keyToDbDate } from "@/lib/time";
import { INSTALLMENT_KINDS } from "@/lib/config";
import { refreshCase } from "./shared";

async function mutateInstallment(fd, operation) {
  const user = await requireStaff(["ADMIN", "KEUANGAN"]);
  const reason = changeReason(fd);
  if (!reason) return { error: "Isi alasan perubahan (5–1000 karakter)" };
  const id = String(fd.get("installmentId"));
  const ref = operation === "ADD" ? null : await prisma.installment.findUnique({ where: { id } });
  if (operation !== "ADD" && !ref) return { error: "Termin tidak ditemukan" };
  const invoiceId = ref?.invoiceId || String(fd.get("invoiceId"));
  const result = await prisma.$transaction(async (tx) => {
    await lockResource(tx, `invoice:${invoiceId}`);
    const inv = await tx.invoice.findUnique({ where: { id: invoiceId } });
    if (!inv || inv.status === "BATAL") return { error: "Tagihan tidak tersedia" };
    const before = ref
      ? await tx.installment.findUnique({ where: { id }, include: { payments: true } })
      : null;
    if (ref && !before) return { error: "Termin sudah berubah" };
    let after;
    if (operation === "DELETE") {
      if (before.payments.length)
        return {
          error:
            "Termin yang memiliki riwayat pembayaran tidak boleh dihapus, termasuk pembayaran ditolak.",
        };
      if ((await tx.installment.count({ where: { invoiceId } })) <= 1)
        return { error: "Tagihan harus punya minimal satu termin." };
      await tx.installment.delete({ where: { id } });
    } else {
      const amount = parseRupiah(fd.get("amount"));
      if (amount == null || amount < 0n) return { error: "Nominal tidak valid" };
      const due = String(fd.get("dueDate") || "");
      if (due && !/^\d{4}-\d{2}-\d{2}$/.test(due)) return { error: "Tanggal tidak valid" };
      const data = { amount, dueDate: due ? keyToDbDate(due) : null };
      if (operation === "ADD") {
        const kind = String(fd.get("kind"));
        const label = String(fd.get("label") || "").trim();
        if (!INSTALLMENT_KINDS.includes(kind) || !label || amount <= 0n)
          return { error: "Isi jenis, keterangan dan nominal" };
        after = await tx.installment.create({
          data: {
            ...data,
            invoiceId,
            kind,
            label,
            sortOrder: await tx.installment.count({ where: { invoiceId } }),
          },
        });
      } else {
        after = await tx.installment.update({ where: { id }, data });
      }
    }
    await recomputeInvoice(invoiceId, tx);
    await audit(
      tx,
      user,
      "Installment",
      after?.id || id,
      operation,
      before,
      after,
      reason,
      inv.caseId,
    );
    return { caseId: inv.caseId };
  });
  if (result.error) return result;
  refreshCase(result.caseId);
  return {
    ok:
      operation === "DELETE"
        ? "Termin dihapus; snapshot tersimpan di riwayat."
        : "Termin tersimpan; riwayat dicatat.",
  };
}

export async function updateInstallmentAction(fd) {
  return mutateInstallment(fd, "UPDATE");
}
export async function deleteInstallmentAction(fd) {
  return mutateInstallment(fd, "DELETE");
}
export async function addInstallmentAction(fd) {
  return mutateInstallment(fd, "ADD");
}
