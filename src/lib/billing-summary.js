import { sumBig } from "./money.js";

export function installmentPaid(inst) {
  return sumBig(inst.payments.filter((p) => p.status === "TERVERIFIKASI").map((p) => p.amount));
}

export function invoiceSummary(invoice) {
  const total = sumBig(invoice.installments.map((i) => i.amount));
  const paid = sumBig(invoice.installments.map(installmentPaid));
  return { total, paid, remaining: total - paid > 0n ? total - paid : 0n };
}
