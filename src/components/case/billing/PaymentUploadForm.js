import { formatRupiah } from "@/lib/money";
import { installmentPaid } from "@/lib/billing-summary";
import { ActionForm, SubmitButton } from "@/components/ActionForm";
import { submitPaymentAction } from "@/app/actions/case/payments";

export function PaymentUploadForm({ installments }) {
  return (
    <section className="panel p-5">
      <h3 className="font-sans text-sm font-semibold">Unggah bukti transfer</h3>
      <p className="hint">
        Nominal dan tanggal dibaca otomatis dari gambar (OCR). Isi manual jika ingin memastikan.
      </p>
      <ActionForm
        action={submitPaymentAction}
        resetOnSuccess
        className="mt-4 grid gap-4 sm:grid-cols-2"
      >
        <div className="sm:col-span-2">
          <label htmlFor="installmentId" className="label">
            Untuk pembayaran
          </label>
          <select id="installmentId" name="installmentId" className="input">
            {installments
              .filter((i) => i.amount === 0n || installmentPaid(i) < i.amount)
              .map((i) => (
                <option key={i.id} value={i.id}>
                  {i.label}
                  {i.amount > 0n ? ` · sisa ${formatRupiah(i.amount - installmentPaid(i))}` : ""}
                </option>
              ))}
          </select>
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="proof" className="label">
            Foto / screenshot bukti transfer
          </label>
          <input
            id="proof"
            name="file"
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="input py-2"
          />
        </div>
        <div>
          <label htmlFor="pamount" className="label">
            Nominal (opsional)
          </label>
          <input
            id="pamount"
            name="amount"
            inputMode="numeric"
            className="input num"
            placeholder="Dibaca otomatis"
          />
        </div>
        <div>
          <label htmlFor="ppaid" className="label">
            Tanggal transfer (opsional)
          </label>
          <input id="ppaid" name="paidAt" type="date" className="input" />
        </div>
        <div className="sm:col-span-2">
          <SubmitButton pendingText="Membaca bukti transfer…">Kirim bukti transfer</SubmitButton>
        </div>
      </ActionForm>
    </section>
  );
}
