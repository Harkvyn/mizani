import Link from "next/link";
import { prisma } from "@/lib/db";
import { ENTITY_LABEL, INVOICE_STATUS_LABEL } from "@/lib/config";
import { formatRupiah, sumBig } from "@/lib/money";
import { formatShortDate } from "@/lib/time";
import { invoiceSummary } from "@/lib/billing-summary";
import { Chip } from "@/components/Chips";
import { Empty } from "@/components/Empty";

export const metadata = { title: "Invoices" };

const TONE = { TERKIRIM: "neutral", SEBAGIAN: "warn", LUNAS: "ok", BATAL: "neutral" };

export default async function TagihanPage({ searchParams }) {
  const sp = await searchParams;
  const showAll = sp.status === "semua";
  const invoices = await prisma.invoice.findMany({
    where: showAll ? {} : { status: { in: ["TERKIRIM", "SEBAGIAN"] } },
    include: {
      case: { include: { client: true } },
      installments: { include: { payments: true }, orderBy: { sortOrder: "asc" } },
    },
    orderBy: { createdAt: "desc" },
  });
  const rows = invoices.map((inv) => ({ inv, ...invoiceSummary(inv) }));
  const pendingCount = rows.reduce(
    (n, r) =>
      n +
      r.inv.installments.flatMap((i) => i.payments).filter((p) => p.status === "MENUNGGU").length,
    0,
  );
  const outstanding = sumBig(rows.filter((r) => r.inv.status !== "BATAL").map((r) => r.remaining));
  const today = new Date().toISOString().slice(0, 10);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm">
          {showAll ? "Semua tagihan" : "Tagihan belum lunas"} · sisa{" "}
          <span className="num font-semibold">{formatRupiah(outstanding)}</span>
          {pendingCount > 0 && (
            <span className="text-warn"> · {pendingCount} bukti transfer menunggu verifikasi</span>
          )}
        </p>
        <Link
          href={showAll ? "/panel/keuangan" : "/panel/keuangan?status=semua"}
          className="text-sm underline underline-offset-4"
        >
          {showAll ? "Hanya yang belum lunas" : "Tampilkan semua"}
        </Link>
      </div>

      <div className="panel overflow-x-auto">
        {rows.length === 0 ? (
          <Empty title={showAll ? "Belum ada tagihan" : "Semua tagihan sudah lunas"}>
            Tagihan dibuat otomatis saat client menyetujui Proposal Jasa Hukum.
          </Empty>
        ) : (
          <>
            <ul className="divide-y divide-line md:hidden">
              {rows.map(({ inv, total, remaining }) => {
                const waiting = inv.installments
                  .flatMap((i) => i.payments)
                  .some((p) => p.status === "MENUNGGU");
                return (
                  <li key={inv.id}>
                    <Link
                      href={`/panel/perkara/${inv.caseId}?tab=tagihan`}
                      className="block px-4 py-3 hover:bg-paper"
                    >
                      <span className="block font-medium">{inv.case.title}</span>
                      <span className="num mt-0.5 block text-xs text-muted">
                        {inv.number} · {inv.case.client.name || inv.case.client.email}
                      </span>
                      <span className="mt-2 flex items-baseline justify-between gap-3 text-sm">
                        <span className="text-muted">
                          Sisa dari <span className="num">{formatRupiah(total)}</span>
                        </span>
                        <span className="num font-semibold">{formatRupiah(remaining)}</span>
                      </span>
                      <span className="mt-2 flex flex-wrap gap-1.5">
                        <Chip tone={TONE[inv.status]}>{INVOICE_STATUS_LABEL[inv.status]}</Chip>
                        {waiting && <Chip tone="warn">Perlu verifikasi</Chip>}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
            <table className="data-table hidden min-w-[820px] md:table">
              <thead>
                <tr>
                  <th>Perkara</th>
                  <th>Entitas</th>
                  <th className="text-right">Total</th>
                  <th className="text-right">Dibayar</th>
                  <th className="text-right">Sisa</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {rows.map(({ inv, total, paid, remaining }) => {
                  const waiting = inv.installments
                    .flatMap((i) => i.payments)
                    .some((p) => p.status === "MENUNGGU");
                  const overdue = inv.installments.some(
                    (i) =>
                      i.dueDate &&
                      i.dueDate.toISOString().slice(0, 10) < today &&
                      i.payments
                        .filter((p) => p.status === "TERVERIFIKASI")
                        .reduce((s, p) => s + p.amount, 0n) < i.amount,
                  );
                  return (
                    <tr key={inv.id} className="hover:bg-paper">
                      <td>
                        <Link
                          href={`/panel/perkara/${inv.caseId}?tab=tagihan`}
                          className="font-medium hover:underline"
                        >
                          {inv.case.title}
                        </Link>
                        <div className="num text-xs text-muted">
                          {inv.number} · {inv.case.client.name || inv.case.client.email} ·{" "}
                          {formatShortDate(inv.createdAt)}
                        </div>
                      </td>
                      <td className="whitespace-nowrap">{ENTITY_LABEL[inv.case.entity]}</td>
                      <td className="num text-right">{formatRupiah(total)}</td>
                      <td className="num text-right">{formatRupiah(paid)}</td>
                      <td className="num text-right font-medium">{formatRupiah(remaining)}</td>
                      <td>
                        <div className="flex flex-wrap gap-1.5">
                          <Chip tone={TONE[inv.status]}>{INVOICE_STATUS_LABEL[inv.status]}</Chip>
                          {waiting && <Chip tone="warn">Perlu verifikasi</Chip>}
                          {overdue && <Chip tone="urgent">Lewat jatuh tempo</Chip>}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </>
        )}
      </div>
    </div>
  );
}
