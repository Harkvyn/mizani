import { audit, lockResource } from "./audit.js";
import { recomputeInvoice, createInvoiceFromProposal } from "./billing.js";

export class ConflictError extends Error {}

export async function decidePayment(db, user, id, data, reason) {
  return db.$transaction(async (tx) => {
    const ref = await tx.payment.findUnique({ where: { id }, include: { installment: true } });
    if (!ref) throw new ConflictError("Pembayaran tidak ditemukan");
    await lockResource(tx, `invoice:${ref.installment.invoiceId}`);
    const p = await tx.payment.findUniqueOrThrow({
      where: { id },
      include: {
        installment: { include: { invoice: { include: { case: true } } } },
      },
    });
    if (p.installment.invoice.status === "BATAL")
      throw new ConflictError("Tagihan sudah dibatalkan");
    const result = await tx.payment.updateMany({
      where: { id, status: "MENUNGGU" },
      data: { ...data, verifiedById: user.id, verifiedAt: new Date() },
    });
    if (result.count !== 1) throw new ConflictError("Pembayaran ini sudah diproses");
    const after = await tx.payment.findUniqueOrThrow({ where: { id } });
    const inv = await recomputeInvoice(p.installment.invoiceId, tx);
    await audit(tx, user, "Payment", id, data.status, p, after, reason, inv.caseId);
    return { p, inv, after };
  });
}

// Caller mengotorisasi pemilik/tim; pemeriksaan status dilakukan lagi di dalam transaksi.
export async function transitionProposal(db, user, id, from, to, reason) {
  return db.$transaction(async (tx) => {
    const ref = await tx.proposal.findUnique({ where: { id } });
    if (!ref) throw new ConflictError("Proposal tidak ditemukan");
    await lockResource(tx, `case:${ref.caseId}`);
    const p = await tx.proposal.findUniqueOrThrow({ where: { id }, include: { case: true } });
    if (from === "DRAFT" && to === "TERKIRIM") {
      const existing = await tx.proposal.findFirst({
        where: { caseId: p.caseId, id: { not: id }, status: { in: ["TERKIRIM", "DISETUJUI"] } },
      });
      if (existing) throw new ConflictError("Perkara sudah memiliki proposal terkirim/disetujui");
    }
    const changed = await tx.proposal.updateMany({
      where: { id, status: from },
      data: {
        status: to,
        respondedAt: ["DISETUJUI", "DITOLAK"].includes(to) ? new Date() : null,
      },
    });
    if (changed.count !== 1)
      throw new ConflictError("Status proposal sudah berubah. Muat ulang halaman.");
    if (to === "DISETUJUI") await createInvoiceFromProposal(id, tx);
    const after = await tx.proposal.findUniqueOrThrow({ where: { id } });
    await audit(tx, user, "Proposal", id, to, p, after, reason, p.caseId);
    return p;
  });
}
