import { INSTALLMENT_KIND_LABEL, PROPOSAL_STATUS_LABEL } from "@/lib/config";
import { formatRupiah } from "@/lib/money";
import { formatShortDate, dbDateToKey } from "@/lib/time";
import { ActionForm, SubmitButton } from "@/components/ActionForm";
import { Chip } from "@/components/Chips";
import { Printer } from "lucide-react";
import { ProposalBuilder } from "../ProposalBuilder";
import {
  sendProposalAction,
  staffAcceptProposalAction,
  clientRespondProposalAction,
  reviseProposalAction,
} from "@/app/actions/case/proposals";

const PROPOSAL_TONE = { DRAFT: "neutral", TERKIRIM: "warn", DISETUJUI: "ok", DITOLAK: "urgent" };

function ProposalView({ p }) {
  return (
    <div className="space-y-3">
      <p className="text-sm whitespace-pre-line">{p.scope}</p>
      <table className="data-table">
        <tbody>
          {p.items.map((it) => (
            <tr key={it.id}>
              <td>
                {it.label}
                <div className="text-xs text-muted">{INSTALLMENT_KIND_LABEL[it.kind]}</div>
              </td>
              <td className="text-muted">
                {it.dueDate ? `Jatuh tempo ${formatShortDate(it.dueDate)}` : ""}
              </td>
              <td className="num text-right">
                {it.amount > 0n ? formatRupiah(it.amount) : "Ditetapkan kemudian"}
              </td>
            </tr>
          ))}
          <tr>
            <td className="font-medium">Total</td>
            <td />
            <td className="num text-right font-semibold">{formatRupiah(p.total)}</td>
          </tr>
        </tbody>
      </table>
    </div>
  );
}

export function ProposalSection({ caseId, proposals, invoice, role, canManageProposal = true }) {
  const canPropose = canManageProposal && (role === "finance" || role === "lawyer");
  const latest = proposals[0];
  const draft = proposals.find((p) => p.status === "DRAFT");
  const sent = proposals.find((p) => p.status === "TERKIRIM");
  const clientVisible = proposals.filter((p) => p.status !== "DRAFT");

  return (
    <section className="space-y-4">
      <h2 className="text-xl font-semibold">Proposal Jasa Hukum</h2>

      {role === "client" ? (
        clientVisible.length === 0 ? (
          <p className="panel p-5 text-sm text-muted">
            Advokat sedang menyiapkan proposal. Anda akan diberi tahu saat proposal siap.
          </p>
        ) : (
          clientVisible.map((p) => (
            <div key={p.id} className="panel p-5">
              <div className="mb-3 flex items-center justify-between gap-2">
                <p className="text-sm text-muted">{formatShortDate(p.createdAt)}</p>
                <div className="flex items-center gap-2">
                  <Chip tone={PROPOSAL_TONE[p.status]}>{PROPOSAL_STATUS_LABEL[p.status]}</Chip>
                  <a
                    href={`/cetak/proposal/${p.id}`}
                    target="_blank"
                    rel="noreferrer"
                    className="btn-ghost btn-sm"
                  >
                    <Printer size={14} aria-hidden /> Cetak
                  </a>
                </div>
              </div>
              <ProposalView p={p} />
              {p.status === "TERKIRIM" && (
                <div className="mt-5 flex flex-wrap gap-2 border-t border-line pt-4">
                  <ActionForm action={clientRespondProposalAction}>
                    <input type="hidden" name="proposalId" value={p.id} />
                    <input type="hidden" name="decision" value="setuju" />
                    <SubmitButton className="btn-accent">Setujui proposal</SubmitButton>
                  </ActionForm>
                  <ActionForm action={clientRespondProposalAction}>
                    <input type="hidden" name="proposalId" value={p.id} />
                    <input type="hidden" name="decision" value="tolak" />
                    <SubmitButton className="btn-ghost">Tolak</SubmitButton>
                  </ActionForm>
                </div>
              )}
            </div>
          ))
        )
      ) : (
        <>
          {proposals
            .filter((p) => p.status !== "DRAFT")
            .map((p) => (
              <details
                key={p.id}
                className="panel p-5"
                open={p.status === "TERKIRIM" || (p === latest && !invoice)}
              >
                <summary className="flex cursor-pointer list-none items-center justify-between gap-2">
                  <span className="text-sm">
                    Proposal {formatShortDate(p.createdAt)} ·{" "}
                    <span className="num">{formatRupiah(p.total)}</span>
                  </span>
                  <Chip tone={PROPOSAL_TONE[p.status]}>{PROPOSAL_STATUS_LABEL[p.status]}</Chip>
                </summary>
                <div className="mt-4">
                  <ProposalView p={p} />
                </div>
                <a
                  href={`/cetak/proposal/${p.id}`}
                  target="_blank"
                  rel="noreferrer"
                  className="btn-ghost btn-sm mt-4"
                >
                  <Printer size={14} aria-hidden /> Cetak proposal
                </a>
                {canPropose && p.status === "TERKIRIM" && (
                  <div className="mt-4 flex flex-wrap gap-2 border-t border-line pt-4">
                    <ActionForm action={staffAcceptProposalAction}>
                      <input type="hidden" name="proposalId" value={p.id} />
                      <input
                        name="reason"
                        className="input mt-2"
                        required
                        minLength={5}
                        maxLength={1000}
                        placeholder="Sumber persetujuan (email/tanda tangan)"
                        aria-label="Sumber persetujuan (email/tanda tangan)"
                      />
                      <SubmitButton className="btn-ghost btn-sm">
                        Tandai disetujui (tanda tangan offline)
                      </SubmitButton>
                    </ActionForm>
                    <ActionForm action={reviseProposalAction}>
                      <input type="hidden" name="proposalId" value={p.id} />
                      <input
                        name="reason"
                        className="input mt-2"
                        required
                        minLength={5}
                        maxLength={1000}
                        placeholder="Alasan perubahan"
                        aria-label="Alasan perubahan"
                      />
                      <SubmitButton className="btn-ghost btn-sm">Tarik untuk revisi</SubmitButton>
                    </ActionForm>
                  </div>
                )}
                {canPropose && p.status === "DITOLAK" && p === latest && !draft && (
                  <ActionForm
                    action={reviseProposalAction}
                    className="mt-4 border-t border-line pt-4"
                  >
                    <input type="hidden" name="proposalId" value={p.id} />
                    <input
                      name="reason"
                      className="input mt-2"
                      required
                      minLength={5}
                      maxLength={1000}
                      placeholder="Alasan perubahan"
                      aria-label="Alasan perubahan"
                    />
                    <SubmitButton className="btn-ghost btn-sm">Buat revisi</SubmitButton>
                  </ActionForm>
                )}
              </details>
            ))}

          {canPropose && !invoice && !sent && (!latest || draft || latest.status === "DRAFT") && (
            <div className="panel p-5">
              <p className="mb-4 text-sm text-muted">
                {draft
                  ? "Draf belum dikirim ke client."
                  : "Susun proposal biaya. Tagihan dibuat otomatis setelah client menyetujui."}
              </p>
              <ProposalBuilder
                key={draft?.id || "new"}
                caseId={caseId}
                initial={
                  draft && {
                    scope: draft.scope,
                    items: draft.items.map((it) => ({
                      kind: it.kind,
                      label: it.label,
                      amount: it.amount.toString(),
                      dueDate: it.dueDate ? dbDateToKey(it.dueDate) : "",
                    })),
                  }
                }
              />
              {draft && (
                <a
                  href={`/cetak/proposal/${draft.id}`}
                  target="_blank"
                  rel="noreferrer"
                  className="btn-ghost btn-sm mt-4"
                >
                  <Printer size={14} aria-hidden /> Pratinjau cetak
                </a>
              )}
              {draft && (
                <ActionForm action={sendProposalAction} className="mt-4 border-t border-line pt-4">
                  <input type="hidden" name="proposalId" value={draft.id} />
                  <SubmitButton className="btn-accent">Kirim ke client</SubmitButton>
                </ActionForm>
              )}
            </div>
          )}
          {!canPropose && proposals.length === 0 && (
            <p className="text-sm text-muted">Belum ada proposal.</p>
          )}
        </>
      )}
    </section>
  );
}
