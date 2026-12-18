import { InvoiceSection } from "./billing/InvoiceSection";
import { ProposalSection } from "./billing/ProposalSection";

/**
 * @param {object} props
 * @param {object} props.c - Perkara yang sedang ditampilkan.
 * @param {Array<object>} props.proposals - Proposal dari yang terbaru ke terlama.
 * @param {object|null} props.invoice - Tagihan beserta termin dan pembayarannya.
 * @param {"finance"|"lawyer"|"staff"|"client"} props.role - Hak tampilan; action memeriksa otorisasi lagi di server.
 */
export function Billing({ c, proposals, invoice, role, canManageProposal = true }) {
  if (c.type === "PRO_BONO") {
    return (
      <div className="panel p-5 text-sm text-muted">
        Perkara Pro Bono tidak memiliki proposal biaya maupun tagihan. Biaya perkara (jika ada)
        dicatat di menu Keuangan.
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {invoice && <InvoiceSection invoice={invoice} role={role} />}
      <ProposalSection
        canManageProposal={canManageProposal}
        caseId={c.id}
        proposals={proposals}
        invoice={invoice}
        role={role}
      />
    </div>
  );
}
