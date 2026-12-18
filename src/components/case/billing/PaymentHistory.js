import { PAYMENT_STATUS_LABEL } from "@/lib/config";
import { formatRupiah } from "@/lib/money";
import { formatShortDate, dbDateToKey } from "@/lib/time";
import { ActionForm, SubmitButton } from "@/components/ActionForm";
import { Chip } from "@/components/Chips";
import { verifyPaymentAction } from "@/app/actions/case/payments";

const PAYMENT_TONE = { MENUNGGU: "warn", TERVERIFIKASI: "ok", DITOLAK: "urgent" };

export function PaymentHistory({ payments, role }) {
  return (
    <ul className="divide-y divide-line border-t border-line">
      {payments.map((p) => (
        <li key={p.id} className="px-5 py-3 text-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span>
              <span className="num font-medium">{formatRupiah(p.amount)}</span>
              <span className="text-muted">
                {" "}
                · {formatShortDate(p.paidAt)}
                {p.bank && ` · ${p.bank}`}
              </span>
              {p.proofDocumentId && (
                <a
                  href={`/api/files/${p.proofDocumentId}?lihat`}
                  target="_blank"
                  rel="noreferrer"
                  className="ml-2 underline underline-offset-4"
                >
                  Bukti
                </a>
              )}
            </span>
            <Chip tone={PAYMENT_TONE[p.status]}>{PAYMENT_STATUS_LABEL[p.status]}</Chip>
          </div>
          {p.status === "DITOLAK" && <p className="mt-1 text-urgent">Alasan: {p.rejectReason}</p>}
          {role === "finance" && p.status === "MENUNGGU" && (
            <div className="mt-3 rounded-md bg-paper p-3">
              <p className="text-xs text-muted">
                Hasil OCR:{" "}
                {p.ocrAmount ? (
                  <span className="num text-ink">{formatRupiah(p.ocrAmount)}</span>
                ) : (
                  "nominal tidak terbaca"
                )}
                {p.ocrDate && ` · ${formatShortDate(p.ocrDate)}`}
                {p.ocrBank && ` · ${p.ocrBank}`}
                {p.ocrAmount && p.ocrAmount !== p.amount && (
                  <span className="text-warn"> · berbeda dengan nominal yang diisi</span>
                )}
              </p>
              <ActionForm
                action={verifyPaymentAction}
                className="mt-3 flex flex-wrap items-end gap-2"
              >
                <input type="hidden" name="paymentId" value={p.id} />
                <input type="hidden" name="decision" value="setuju" />
                <div>
                  <label className="hint mt-0 mb-1 block" htmlFor={`va${p.id}`}>
                    Nominal diterima
                  </label>
                  <input
                    id={`va${p.id}`}
                    name="amount"
                    className="input num w-40 py-1.5"
                    defaultValue={p.amount.toString()}
                  />
                </div>
                <div>
                  <label className="hint mt-0 mb-1 block" htmlFor={`vd${p.id}`}>
                    Tanggal
                  </label>
                  <input
                    id={`vd${p.id}`}
                    name="paidAt"
                    type="date"
                    className="input py-1.5"
                    defaultValue={dbDateToKey(p.paidAt)}
                  />
                </div>
                <SubmitButton className="btn-accent btn-sm">Verifikasi</SubmitButton>
              </ActionForm>
              <ActionForm
                action={verifyPaymentAction}
                className="mt-2 flex flex-wrap items-end gap-2"
              >
                <input type="hidden" name="paymentId" value={p.id} />
                <input type="hidden" name="decision" value="tolak" />
                <input
                  name="reason"
                  className="input min-w-48 flex-1 py-1.5"
                  placeholder="Alasan penolakan"
                  aria-label="Alasan penolakan"
                />
                <SubmitButton className="btn-danger btn-sm">Tolak</SubmitButton>
              </ActionForm>
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}
