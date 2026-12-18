import { prisma } from "@/lib/db";
import { sumBig } from "@/lib/money";
import { installmentPaid } from "@/lib/billing-summary";
import { keyToDbDate, addDays, dbDateToKey, fromWib } from "@/lib/time";

export function parseRange(sp) {
  const today = new Date().toISOString().slice(0, 10);
  const ok = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s || "");
  const from = ok(sp.dari) ? sp.dari : `${today.slice(0, 4)}-01-01`;
  const to = ok(sp.sampai) ? sp.sampai : today;
  const entity = ["PAHAM", "MIZANI", "AMP"].includes(sp.entitas) ? sp.entitas : null;
  return { from, to, entity };
}

async function loadRange({ from, to, entity }) {
  const dateWhere = { gte: keyToDbDate(from), lt: keyToDbDate(addDays(to, 1)) };
  const [payments, expenses] = await Promise.all([
    prisma.payment.findMany({
      where: {
        status: "TERVERIFIKASI",
        paidAt: dateWhere,
        ...(entity ? { installment: { invoice: { case: { entity } } } } : {}),
      },
      include: { installment: { include: { invoice: { include: { case: true } } } } },
    }),
    prisma.expense.findMany({
      where: { archivedAt: null, date: dateWhere, ...(entity ? { entity } : {}) },
      include: { case: true, lawyer: true },
    }),
  ]);
  return { payments, expenses };
}

const byKind = (expenses, kind) =>
  sumBig(expenses.filter((e) => e.kind === kind).map((e) => e.amount));

export async function monthlyReport(range) {
  const { payments, expenses } = await loadRange(range);
  const months = [];
  let [y, m] = range.from.split("-").map(Number);
  const [ty, tm] = range.to.split("-").map(Number);
  while (y < ty || (y === ty && m <= tm)) {
    months.push(`${y}-${String(m).padStart(2, "0")}`);
    m++;
    if (m > 12) {
      m = 1;
      y++;
    }
  }
  const rows = months.map((key) => {
    const inMonth = (d) => dbDateToKey(d).startsWith(key);
    const income = sumBig(payments.filter((p) => inMonth(p.paidAt)).map((p) => p.amount));
    const ex = expenses.filter((e) => inMonth(e.date));
    const operasional = byKind(ex, "OPERASIONAL");
    const biayaPerkara = byKind(ex, "BIAYA_PERKARA");
    const feeAdvokat = byKind(ex, "FEE_ADVOKAT");
    return {
      key,
      income,
      operasional,
      biayaPerkara,
      feeAdvokat,
      profit: income - operasional - biayaPerkara - feeAdvokat,
    };
  });
  const total = ["income", "operasional", "biayaPerkara", "feeAdvokat", "profit"].reduce(
    (acc, k) => ({ ...acc, [k]: sumBig(rows.map((r) => r[k])) }),
    { key: "Total" },
  );
  return { rows, total };
}

// Per perkara memakai angka sepanjang umur perkara (bukan hanya rentang tanggal)
export async function caseReport({ entity }) {
  const cases = await prisma.case.findMany({
    where: {
      ...(entity ? { entity } : {}),
      OR: [{ type: "BERBAYAR" }, { expenses: { some: { archivedAt: null } } }],
    },
    include: {
      client: true,
      leadLawyer: true,
      expenses: { where: { archivedAt: null } },
      invoices: {
        where: { status: { not: "BATAL" } },
        include: { installments: { include: { payments: true } } },
      },
    },
    orderBy: { createdAt: "desc" },
  });
  return cases.map((c) => {
    const inst = c.invoices.flatMap((i) => i.installments);
    const contract = sumBig(inst.map((i) => i.amount));
    const paid = sumBig(inst.map(installmentPaid));
    const biayaPerkara = byKind(c.expenses, "BIAYA_PERKARA");
    const feeAdvokat = byKind(c.expenses, "FEE_ADVOKAT");
    return {
      id: c.id,
      code: c.code,
      title: c.title,
      client: c.client.name || c.client.email,
      lawyer: c.leadLawyer.name,
      type: c.type,
      contract,
      paid,
      remaining: contract - paid > 0n ? contract - paid : 0n,
      biayaPerkara,
      feeAdvokat,
      margin: paid - biayaPerkara - feeAdvokat,
    };
  });
}

export async function lawyerReport(range) {
  const { payments, expenses } = await loadRange(range);
  const lawyers = await prisma.user.findMany({
    where: { role: "ADVOKAT" },
    orderBy: { name: "asc" },
  });
  const start = fromWib(range.from, 0);
  const end = fromWib(addDays(range.to, 1), 0);
  const [consults, cases] = await Promise.all([
    prisma.consultation.groupBy({
      by: ["assignedToId"],
      where: { createdAt: { gte: start, lt: end }, assignedToId: { not: null } },
      _count: true,
    }),
    prisma.case.groupBy({
      by: ["leadLawyerId"],
      where: {
        createdAt: { gte: start, lt: end },
        ...(range.entity ? { entity: range.entity } : {}),
      },
      _count: true,
    }),
  ]);
  return lawyers.map((l) => ({
    id: l.id,
    name: l.name,
    consultations: consults.find((x) => x.assignedToId === l.id)?._count || 0,
    cases: cases.find((x) => x.leadLawyerId === l.id)?._count || 0,
    revenue: sumBig(
      payments.filter((p) => p.installment.invoice.case.leadLawyerId === l.id).map((p) => p.amount),
    ),
    fee: sumBig(
      expenses.filter((e) => e.kind === "FEE_ADVOKAT" && e.lawyerId === l.id).map((e) => e.amount),
    ),
  }));
}
