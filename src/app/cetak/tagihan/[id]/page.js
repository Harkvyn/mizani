import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { loadCaseForPrint } from "@/lib/print-access";
import { INSTALLMENT_KIND_LABEL, INVOICE_STATUS_LABEL } from "@/lib/config";
import { formatRupiah } from "@/lib/money";
import { formatDate, formatShortDate } from "@/lib/time";
import { installmentPaid, invoiceSummary } from "@/lib/billing-summary";
import { Letter, PartyBlock } from "@/components/print/Letter";

export const metadata = { title: "Tagihan" };

export default async function PrintInvoice({ params }) {
  const { id } = await params;
  const inv = await prisma.invoice.findUnique({
    where: { id },
    include: {
      installments: {
        include: { payments: { where: { status: "TERVERIFIKASI" }, orderBy: { paidAt: "asc" } } },
        orderBy: { sortOrder: "asc" },
      },
    },
  });
  if (!inv) notFound();
  const { c, bankInfo, staff } = await loadCaseForPrint(inv.caseId, `/cetak/tagihan/${id}`);
  const { total, paid, remaining } = invoiceSummary(inv);
  const payments = inv.installments.flatMap((i) =>
    i.payments.map((p) => ({ ...p, label: i.label })),
  );

  return (
    <Letter
      entity={c.entity}
      title={inv.status === "LUNAS" ? "Tagihan · Lunas" : "Tagihan"}
      number={inv.number}
      date={formatDate(new Date(), { weekday: undefined })}
      backHref={staff ? `/panel/perkara/${c.id}?tab=tagihan` : `/akun/perkara/${c.id}?tab=tagihan`}
    >
      <PartyBlock
        rows={[
          ["Ditagihkan kepada", c.client.name || c.client.email],
          ["Perkara", `${c.title} (${c.code})`],
          ["Status", INVOICE_STATUS_LABEL[inv.status]],
        ]}
      />

      <table className="mt-8 w-full border-collapse text-left">
        <thead>
          <tr className="border-b border-line-strong text-xs text-muted">
            <th className="py-2 pr-3 font-medium">Keterangan</th>
            <th className="py-2 pr-3 font-medium">Jatuh tempo</th>
            <th className="py-2 pr-3 text-right font-medium">Nominal</th>
            <th className="py-2 text-right font-medium">Dibayar</th>
          </tr>
        </thead>
        <tbody>
          {inv.installments.map((i) => (
            <tr key={i.id} className="border-b border-line">
              <td className="py-2 pr-3">
                {i.label}
                <span className="block text-xs text-muted">{INSTALLMENT_KIND_LABEL[i.kind]}</span>
              </td>
              <td className="py-2 pr-3">{i.dueDate ? formatShortDate(i.dueDate) : "–"}</td>
              <td className="num py-2 pr-3 text-right">
                {i.amount > 0n ? formatRupiah(i.amount) : "Ditetapkan kemudian"}
              </td>
              <td className="num py-2 text-right">{formatRupiah(installmentPaid(i))}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <dl className="mt-4 ml-auto w-72 space-y-1">
        <div className="flex justify-between">
          <dt className="text-muted">Total</dt>
          <dd className="num">{formatRupiah(total)}</dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-muted">Sudah dibayar</dt>
          <dd className="num">{formatRupiah(paid)}</dd>
        </div>
        <div className="flex justify-between border-t border-line-strong pt-1 text-base font-bold">
          <dt>Sisa tagihan</dt>
          <dd className="num">{formatRupiah(remaining)}</dd>
        </div>
      </dl>

      {payments.length > 0 && (
        <>
          <h2 className="mt-8 text-sm font-bold">Riwayat pembayaran terverifikasi</h2>
          <ul className="mt-2 space-y-1">
            {payments.map((p) => (
              <li key={p.id} className="flex justify-between gap-4">
                <span>
                  {formatShortDate(p.paidAt)} · {p.label}
                  {p.bank && ` · ${p.bank}`}
                </span>
                <span className="num">{formatRupiah(p.amount)}</span>
              </li>
            ))}
          </ul>
        </>
      )}

      {bankInfo && remaining > 0n && (
        <div className="mt-8 rounded-md border border-line p-4 break-inside-avoid">
          <h2 className="text-sm font-bold">Pembayaran ditransfer ke</h2>
          <p className="mt-1 whitespace-pre-line">{bankInfo}</p>
          <p className="mt-2 text-xs text-muted">
            Cantumkan nomor tagihan {inv.number} pada berita transfer.
          </p>
        </div>
      )}

      <p className="mt-10 text-xs text-muted">
        Dokumen ini dibuat oleh sistem MIZANI berdasarkan data pembayaran terverifikasi.
      </p>
    </Letter>
  );
}
