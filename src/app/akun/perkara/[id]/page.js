import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { CASE_STATUS_LABEL, CASE_TYPE_LABEL } from "@/lib/config";
import { Chip } from "@/components/Chips";
import { Documents } from "@/components/case/Documents";
import { Timeline } from "@/components/case/Timeline";
import { Billing } from "@/components/case/Billing";

const TABS = [
  ["timeline", "Perkembangan"],
  ["dokumen", "Dokumen"],
  ["tagihan", "Proposal & tagihan"],
];

export default async function ClientCasePage({ params, searchParams }) {
  const { id } = await params;
  const sp = await searchParams;
  const user = await requireUser(`/akun/perkara/${id}`);
  const tab = TABS.some(([k]) => k === sp.tab) ? sp.tab : "timeline";

  const c = await prisma.case.findFirst({
    where: { id, clientId: user.id },
    include: {
      area: true,
      leadLawyer: true,
      timeline: { where: { visibleToClient: true, archivedAt: null } },
      documents: {
        where: { OR: [{ sharedWithClient: true }, { uploadedById: user.id }] },
        include: { uploader: true },
        orderBy: { createdAt: "desc" },
      },
      proposals: {
        where: { status: { not: "DRAFT" } },
        include: { items: { orderBy: { sortOrder: "asc" } } },
        orderBy: { createdAt: "desc" },
      },
      invoices: {
        where: { status: { not: "BATAL" } },
        include: {
          installments: {
            include: { payments: { orderBy: { createdAt: "asc" } } },
            orderBy: { sortOrder: "asc" },
          },
        },
      },
    },
  });
  if (!c) notFound();

  const waiting = c.proposals.some((p) => p.status === "TERKIRIM");

  return (
    <div>
      <Link href="/akun" className="text-sm text-muted hover:text-ink">
        ← Kembali
      </Link>
      <h1 className="mt-3 text-3xl font-semibold">{c.title}</h1>
      <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-muted">
        <span className="num">{c.code}</span>·<span>{c.area.name}</span>·
        <span>Advokat {c.leadLawyer.name}</span>
        <Chip tone={c.status === "AKTIF" ? "accent" : "neutral"}>
          {CASE_STATUS_LABEL[c.status]}
        </Chip>
        {c.type === "PRO_BONO" && <Chip>{CASE_TYPE_LABEL.PRO_BONO}</Chip>}
      </div>

      {waiting && tab !== "tagihan" && (
        <p className="mt-5 rounded-md bg-warn-soft px-4 py-3 text-sm text-warn">
          Proposal Jasa Hukum menunggu persetujuan Anda.{" "}
          <Link
            href={`/akun/perkara/${c.id}?tab=tagihan`}
            className="font-medium underline underline-offset-4"
          >
            Lihat proposal
          </Link>
        </p>
      )}

      <nav
        className="mt-6 flex gap-1 overflow-x-auto border-b border-line"
        aria-label="Bagian perkara"
      >
        {TABS.filter(([k]) => k !== "tagihan" || c.type === "BERBAYAR").map(([k, l]) => (
          <Link
            key={k}
            href={`/akun/perkara/${c.id}?tab=${k}`}
            aria-current={tab === k ? "page" : undefined}
            className={`-mb-px border-b-2 px-3 py-2.5 text-sm whitespace-nowrap ${
              tab === k
                ? "border-accent font-medium text-ink"
                : "border-transparent text-muted hover:text-ink"
            }`}
          >
            {l}
          </Link>
        ))}
      </nav>

      <div className="mt-6">
        {tab === "timeline" && <Timeline caseId={c.id} entries={c.timeline} mode="client" />}
        {tab === "dokumen" && <Documents caseId={c.id} documents={c.documents} mode="client" />}
        {tab === "tagihan" && (
          <Billing c={c} proposals={c.proposals} invoice={c.invoices[0] || null} role="client" />
        )}
      </div>
    </div>
  );
}
