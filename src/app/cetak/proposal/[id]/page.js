import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { loadCaseForPrint } from "@/lib/print-access";
import { INSTALLMENT_KIND_LABEL, PROPOSAL_STATUS_LABEL } from "@/lib/config";
import { formatRupiah } from "@/lib/money";
import { formatDate, formatShortDate } from "@/lib/time";
import { Letter, PartyBlock } from "@/components/print/Letter";

export const metadata = { title: "Proposal Jasa Hukum" };

export default async function PrintProposal({ params }) {
  const { id } = await params;
  const p = await prisma.proposal.findUnique({
    where: { id },
    include: { items: { orderBy: { sortOrder: "asc" } } },
  });
  if (!p) notFound();
  const { c, bankInfo, staff } = await loadCaseForPrint(p.caseId, `/cetak/proposal/${id}`);
  if (!staff && p.status === "DRAFT") notFound();

  return (
    <Letter
      entity={c.entity}
      title="Proposal Jasa Hukum"
      number={c.code}
      date={formatDate(p.createdAt, { weekday: undefined })}
      backHref={staff ? `/panel/perkara/${c.id}?tab=tagihan` : `/akun/perkara/${c.id}?tab=tagihan`}
    >
      {p.status !== "DISETUJUI" && (
        <p className="mb-5 rounded-md border border-warn/40 bg-warn-soft px-3 py-2 text-xs text-warn print:[print-color-adjust:exact]">
          Status: {PROPOSAL_STATUS_LABEL[p.status]}
        </p>
      )}
      <PartyBlock
        rows={[
          ["Kepada", c.client.name || c.client.email],
          ["Perkara", c.title],
          ["Bidang", c.area.name],
          ["Advokat penanggung jawab", c.leadLawyer.name],
        ]}
      />

      <h2 className="mt-8 text-sm font-bold">Ruang lingkup layanan</h2>
      <p className="mt-2 whitespace-pre-line">{p.scope}</p>

      <h2 className="mt-8 text-sm font-bold">Rincian biaya & skema pembayaran</h2>
      <table className="mt-2 w-full border-collapse text-left">
        <thead>
          <tr className="border-b border-line-strong text-xs text-muted">
            <th className="py-2 pr-3 font-medium">No</th>
            <th className="py-2 pr-3 font-medium">Keterangan</th>
            <th className="py-2 pr-3 font-medium">Jatuh tempo</th>
            <th className="py-2 text-right font-medium">Nominal</th>
          </tr>
        </thead>
        <tbody>
          {p.items.map((it, i) => (
            <tr key={it.id} className="border-b border-line">
              <td className="num py-2 pr-3">{i + 1}</td>
              <td className="py-2 pr-3">
                {it.label}
                <span className="block text-xs text-muted">{INSTALLMENT_KIND_LABEL[it.kind]}</span>
              </td>
              <td className="py-2 pr-3">{it.dueDate ? formatShortDate(it.dueDate) : "–"}</td>
              <td className="num py-2 text-right">
                {it.amount > 0n ? formatRupiah(it.amount) : "Ditetapkan kemudian"}
              </td>
            </tr>
          ))}
          <tr>
            <td colSpan={3} className="py-3 pr-3 text-right font-bold">
              Total
            </td>
            <td className="num py-3 text-right font-bold">{formatRupiah(p.total)}</td>
          </tr>
        </tbody>
      </table>

      {bankInfo && (
        <div className="mt-6">
          <h2 className="text-sm font-bold">Pembayaran ditransfer ke</h2>
          <p className="mt-1 whitespace-pre-line">{bankInfo}</p>
        </div>
      )}

      <div className="mt-14 grid grid-cols-2 gap-10 text-center break-inside-avoid">
        <div>
          <p>Hormat kami,</p>
          <div className="h-20" />
          <p className="font-semibold">{c.leadLawyer.name}</p>
          <p className="text-xs text-muted">Advokat</p>
        </div>
        <div>
          <p>Menyetujui,</p>
          <div className="h-20" />
          <p className="font-semibold">{c.client.name || "................................"}</p>
          <p className="text-xs text-muted">Klien</p>
        </div>
      </div>
    </Letter>
  );
}
