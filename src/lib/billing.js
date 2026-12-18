import { prisma } from "./db.js";
import { genCode } from "./codes.js";
import { invoiceSummary } from "./billing-summary.js";

// Hitung ulang total & status tagihan dari termin dan pembayaran terverifikasi
export async function recomputeInvoice(invoiceId, db = prisma) {
  const inv = await db.invoice.findUniqueOrThrow({
    where: { id: invoiceId },
    include: { installments: { include: { payments: true } } },
  });
  if (inv.status === "BATAL") return inv;
  const { total, paid } = invoiceSummary(inv);
  const status = total > 0n && paid >= total ? "LUNAS" : paid > 0n ? "SEBAGIAN" : "TERKIRIM";
  return db.invoice.update({ where: { id: invoiceId }, data: { total, status } });
}

export async function createInvoiceFromProposal(proposalId, db = prisma) {
  const p = await db.proposal.findUniqueOrThrow({
    where: { id: proposalId },
    include: { items: true, invoice: true },
  });
  if (p.invoice) return p.invoice;
  const year = new Date().getFullYear();
  return db.invoice.create({
    data: {
      number: genCode(`INV-${year}`).replace(/-\d{6}-/, "-"),
      caseId: p.caseId,
      proposalId: p.id,
      total: p.total,
      installments: {
        create: p.items
          .sort((a, b) => a.sortOrder - b.sortOrder)
          .map((it) => ({
            kind: it.kind,
            label: it.label,
            amount: it.amount,
            dueDate: it.dueDate,
            sortOrder: it.sortOrder,
          })),
      },
    },
  });
}
