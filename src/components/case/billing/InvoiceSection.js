import { INSTALLMENT_KIND_LABEL, INVOICE_STATUS_LABEL } from "@/lib/config";
import { formatRupiah } from "@/lib/money";
import { invoiceSummary } from "@/lib/billing-summary";
import { ActionForm, SubmitButton } from "@/components/ActionForm";
import { Chip } from "@/components/Chips";
import { Printer } from "lucide-react";
import { addInstallmentAction } from "@/app/actions/case/installments";
import { InstallmentCard } from "./InstallmentCard";
import { PaymentUploadForm } from "./PaymentUploadForm";

const INVOICE_TONE = { TERKIRIM: "neutral", SEBAGIAN: "warn", LUNAS: "ok", BATAL: "neutral" };

export function InvoiceSection({ invoice, role }) {
  const summary = invoiceSummary(invoice);
  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold">Tagihan</h2>
          <p className="num text-sm text-muted">{invoice.number}</p>
        </div>
        <div className="flex items-center gap-2">
          <Chip tone={INVOICE_TONE[invoice.status]}>{INVOICE_STATUS_LABEL[invoice.status]}</Chip>
          <a
            href={`/cetak/tagihan/${invoice.id}`}
            target="_blank"
            rel="noreferrer"
            className="btn-ghost btn-sm"
          >
            <Printer size={14} aria-hidden /> Cetak
          </a>
        </div>
      </div>
      <dl className="panel grid divide-y divide-line sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        {[
          ["Total", summary.total],
          ["Sudah dibayar", summary.paid],
          ["Sisa", summary.remaining],
        ].map(([k, v]) => (
          <div key={k} className="flex items-baseline justify-between gap-3 px-4 py-3 sm:block">
            <dt className="text-xs text-muted">{k}</dt>
            <dd className="num font-semibold sm:mt-0.5 sm:text-lg">{formatRupiah(v)}</dd>
          </div>
        ))}
      </dl>

      <ul className="space-y-3">
        {invoice.installments.map((installment) => (
          <InstallmentCard
            key={installment.id}
            installment={installment}
            installmentCount={invoice.installments.length}
            role={role}
          />
        ))}
      </ul>

      {role === "finance" && invoice.status !== "BATAL" && (
        <details className="panel px-5 py-3 text-sm">
          <summary className="cursor-pointer font-medium">Tambah termin</summary>
          <ActionForm
            action={addInstallmentAction}
            resetOnSuccess
            className="mt-3 grid gap-2 sm:grid-cols-[9rem_1fr_9rem_9rem_auto] sm:items-end"
          >
            <input type="hidden" name="invoiceId" value={invoice.id} />
            <select name="kind" className="input py-1.5" aria-label="Jenis" defaultValue="TERMIN">
              {Object.entries(INSTALLMENT_KIND_LABEL).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
            <input
              name="label"
              className="input py-1.5"
              placeholder="Keterangan"
              aria-label="Keterangan"
            />
            <input
              name="amount"
              className="input num py-1.5"
              placeholder="Nominal"
              aria-label="Nominal"
            />
            <input name="dueDate" type="date" className="input py-1.5" aria-label="Jatuh tempo" />
            <input
              name="reason"
              className="input mt-2"
              required
              minLength={5}
              maxLength={1000}
              placeholder="Alasan perubahan"
              aria-label="Alasan perubahan"
            />
            <SubmitButton className="btn-ghost btn-sm">Tambah</SubmitButton>
          </ActionForm>
        </details>
      )}

      {(role === "finance" || role === "client") &&
        summary.remaining > 0n &&
        invoice.status !== "BATAL" && <PaymentUploadForm installments={invoice.installments} />}
    </section>
  );
}
