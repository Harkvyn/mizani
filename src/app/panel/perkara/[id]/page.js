import Link from "next/link";
import { notFound } from "next/navigation";
import { canAccessCaseTeam, caseWhere } from "@/lib/case-access";
import { prisma } from "@/lib/db";
import { requireStaff } from "@/lib/session";
import { CASE_STATUS_LABEL, CASE_TYPE_LABEL, ENTITY_LABEL, EXPENSE_KIND_LABEL } from "@/lib/config";
import { formatShortDate } from "@/lib/time";
import { formatRupiah, sumBig } from "@/lib/money";
import { Chip } from "@/components/Chips";
import { ActionForm, SubmitButton } from "@/components/ActionForm";
import { Documents } from "@/components/case/Documents";
import { Timeline } from "@/components/case/Timeline";
import { Billing } from "@/components/case/Billing";
import { updateCaseAction } from "@/app/actions/case";

const TABS = [
  ["ringkasan", "Overview"],
  ["timeline", "Timeline"],
  ["dokumen", "Documents"],
  ["tagihan", "Proposal & billing"],
];

export default async function CaseDetail({ params, searchParams }) {
  const { id } = await params;
  const sp = await searchParams;
  const user = await requireStaff();
  const tab = TABS.some(([k]) => k === sp.tab) ? sp.tab : "ringkasan";

  const c = await prisma.case.findFirst({
    where: { id, ...caseWhere(user) },
    include: {
      client: true,
      leadLawyer: true,
      area: true,
      consultation: true,
      members: { include: { user: true } },
      timeline: { where: { archivedAt: null } },
      documents: { include: { uploader: true }, orderBy: { createdAt: "desc" } },
      proposals: {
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
      expenses: { where: { archivedAt: null }, orderBy: { date: "desc" } },
    },
  });
  if (!c) notFound();

  const teamAccess = canAccessCaseTeam(user, c);
  if (!teamAccess) {
    c.documents = [];
    c.timeline = [];
    c.description = null;
    c.consultation = null;
  }
  const canEditCase = teamAccess && ["ADMIN", "ADVOKAT", "STAFF"].includes(user.role);
  const canReassign = user.role === "ADMIN";
  const docMode = user.role === "KEUANGAN" ? "readonly" : "staff";
  const timelineMode = user.role === "KEUANGAN" ? "readonly" : "staff";
  const billingRole = ["ADMIN", "KEUANGAN"].includes(user.role)
    ? "finance"
    : user.role === "ADVOKAT"
      ? "lawyer"
      : "staff";
  const lawyers = canReassign
    ? await prisma.user.findMany({
        where: { role: { in: ["ADVOKAT", "STAFF", "KEUANGAN"] }, active: true },
        orderBy: { name: "asc" },
      })
    : [];

  return (
    <div className="max-w-5xl">
      <Link href="/panel/perkara" className="text-sm text-muted hover:text-ink">
        ← All cases
      </Link>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <h1 className="text-[1.75rem] font-semibold">{c.title}</h1>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-muted">
        <span className="num">{c.code}</span>·<span>{c.area.name}</span>·
        <span>{ENTITY_LABEL[c.entity]}</span>
        <Chip tone={c.type === "PRO_BONO" ? "neutral" : "accent"}>{CASE_TYPE_LABEL[c.type]}</Chip>
        <Chip tone={c.status === "AKTIF" ? "accent" : "neutral"}>
          {CASE_STATUS_LABEL[c.status]}
        </Chip>
      </div>

      <nav
        className="mt-6 flex gap-1 overflow-x-auto border-b border-line"
        aria-label="Bagian perkara"
      >
        {TABS.filter(([k]) => teamAccess || !["timeline", "dokumen"].includes(k)).map(([k, l]) => (
          <Link
            key={k}
            href={`/panel/perkara/${c.id}?tab=${k}`}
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
        {tab === "ringkasan" && (
          <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
            <div className="space-y-6">
              <dl className="panel divide-y divide-line">
                {[
                  ["Client", `${c.client.name || "-"} · ${c.client.email}`],
                  ["Kontak", c.client.phone || c.consultation?.contactPhone || "-"],
                  ["Advokat utama", c.leadLawyer.name],
                  ["Tim", c.members.map((m) => m.user.name).join(", ") || "-"],
                  ["Dibuka", formatShortDate(c.createdAt)],
                ].map(([k, v]) => (
                  <div key={k} className="grid gap-1 px-5 py-3 sm:grid-cols-[9rem_1fr]">
                    <dt className="text-sm text-muted">{k}</dt>
                    <dd className="text-sm">{v}</dd>
                  </div>
                ))}
                {c.consultation && (
                  <div className="grid gap-1 px-5 py-3 sm:grid-cols-[9rem_1fr]">
                    <dt className="text-sm text-muted">Asal</dt>
                    <dd className="text-sm">
                      <Link
                        href={`/panel/konsultasi/${c.consultation.id}`}
                        className="underline underline-offset-4"
                      >
                        Konsultasi {c.consultation.code}
                      </Link>
                    </dd>
                  </div>
                )}
                {c.description && (
                  <div className="px-5 py-3">
                    <dt className="text-sm text-muted">Catatan</dt>
                    <dd className="mt-1 text-sm whitespace-pre-line">{c.description}</dd>
                  </div>
                )}
              </dl>

              {c.expenses.length > 0 && (
                <section>
                  <h2 className="font-sans text-sm font-semibold">
                    Biaya yang dicatat untuk perkara ini
                  </h2>
                  <ul className="panel mt-2 divide-y divide-line text-sm">
                    {c.expenses.map((e) => (
                      <li key={e.id} className="flex justify-between gap-3 px-5 py-2.5">
                        <span>
                          {e.note}{" "}
                          <span className="text-muted">
                            · {EXPENSE_KIND_LABEL[e.kind]} · {formatShortDate(e.date)}
                          </span>
                        </span>
                        <span className="num">{formatRupiah(e.amount)}</span>
                      </li>
                    ))}
                    <li className="flex justify-between gap-3 px-5 py-2.5 font-medium">
                      <span>Total</span>
                      <span className="num">
                        {formatRupiah(sumBig(c.expenses.map((e) => e.amount)))}
                      </span>
                    </li>
                  </ul>
                </section>
              )}
            </div>

            {canEditCase && (
              <ActionForm action={updateCaseAction} className="panel h-fit space-y-4 p-5">
                <h2 className="font-sans text-sm font-semibold">Ubah perkara</h2>
                <input type="hidden" name="caseId" value={c.id} />
                <div>
                  <label htmlFor="ctitle" className="label">
                    Judul
                  </label>
                  <input id="ctitle" name="title" className="input" defaultValue={c.title} />
                </div>
                <div>
                  <label htmlFor="cstatus" className="label">
                    Status
                  </label>
                  <select id="cstatus" name="status" className="input" defaultValue={c.status}>
                    {Object.entries(CASE_STATUS_LABEL).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </select>
                </div>
                {canReassign && (
                  <>
                    <div>
                      <label htmlFor="clead" className="label">
                        Advokat utama
                      </label>
                      <select
                        id="clead"
                        name="leadLawyerId"
                        className="input"
                        defaultValue={c.leadLawyerId}
                      >
                        {lawyers
                          .filter((l) => l.role === "ADVOKAT")
                          .map((l) => (
                            <option key={l.id} value={l.id}>
                              {l.name}
                            </option>
                          ))}
                      </select>
                    </div>
                    <fieldset>
                      <legend className="label">Tim</legend>
                      <div className="space-y-1">
                        {lawyers.map((l) => (
                          <label key={l.id} className="flex items-center gap-2 text-sm">
                            <input
                              type="checkbox"
                              name="members"
                              value={l.id}
                              defaultChecked={c.members.some((m) => m.userId === l.id)}
                              className="accent-[var(--accent)]"
                            />
                            {l.name}
                          </label>
                        ))}
                      </div>
                    </fieldset>
                  </>
                )}
                <div>
                  <label htmlFor="cdesc" className="label">
                    Catatan
                  </label>
                  <textarea
                    id="cdesc"
                    name="description"
                    rows={4}
                    className="input"
                    defaultValue={c.description || ""}
                  />
                </div>
                <label className="label">
                  Alasan perubahan
                  <input
                    name="reason"
                    className="input mt-1"
                    required
                    minLength={5}
                    maxLength={1000}
                  />
                </label>
                <SubmitButton>Simpan</SubmitButton>
              </ActionForm>
            )}
          </div>
        )}
        {teamAccess && tab === "timeline" && (
          <Timeline caseId={c.id} entries={c.timeline} mode={timelineMode} />
        )}
        {teamAccess && tab === "dokumen" && (
          <Documents caseId={c.id} documents={c.documents} mode={docMode} />
        )}
        {tab === "tagihan" && (
          <Billing
            c={c}
            proposals={c.proposals}
            invoice={c.invoices[0] || null}
            role={billingRole}
            canManageProposal={teamAccess}
          />
        )}
      </div>
    </div>
  );
}
