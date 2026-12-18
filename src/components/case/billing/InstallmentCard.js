import { INSTALLMENT_KIND_LABEL } from "@/lib/config";
import { formatRupiah } from "@/lib/money";
import { formatShortDate, dbDateToKey } from "@/lib/time";
import { installmentPaid } from "@/lib/billing-summary";
import { ActionForm, SubmitButton } from "@/components/ActionForm";
import { Chip } from "@/components/Chips";
import { updateInstallmentAction, deleteInstallmentAction } from "@/app/actions/case/installments";
import { PaymentHistory } from "./PaymentHistory";

export function InstallmentCard({ installment: inst, installmentCount, role }) {
  const paid = installmentPaid(inst);
  const done = inst.amount > 0n && paid >= inst.amount;
  return (
    <li className="panel">
      <div className="flex flex-wrap items-start justify-between gap-3 px-5 py-4">
        <div>
          <p className="font-medium">{inst.label}</p>
          <p className="text-sm text-muted">
            {INSTALLMENT_KIND_LABEL[inst.kind]}
            {inst.dueDate && ` · jatuh tempo ${formatShortDate(inst.dueDate)}`}
          </p>
        </div>
        <div className="text-right">
          <p className="num font-semibold">
            {inst.amount > 0n ? formatRupiah(inst.amount) : "Belum ditetapkan"}
          </p>
          <p className="num text-xs text-muted">dibayar {formatRupiah(paid)}</p>
          {done && <Chip tone="ok">Lunas</Chip>}
        </div>
      </div>

      {inst.payments.length > 0 && <PaymentHistory payments={inst.payments} role={role} />}

      {role === "finance" && !done && (
        <details className="border-t border-line px-5 py-3 text-sm">
          <summary className="cursor-pointer text-muted hover:text-ink">
            Ubah / hapus termin
          </summary>
          <ActionForm
            action={updateInstallmentAction}
            className="mt-3 flex flex-wrap items-end gap-2"
          >
            <input type="hidden" name="installmentId" value={inst.id} />
            <input
              name="amount"
              className="input num w-40 py-1.5"
              defaultValue={inst.amount.toString()}
              aria-label="Nominal"
            />
            <input
              name="dueDate"
              type="date"
              className="input w-auto py-1.5"
              defaultValue={inst.dueDate ? dbDateToKey(inst.dueDate) : ""}
              aria-label="Jatuh tempo"
            />
            <input
              name="reason"
              className="input mt-2"
              required
              minLength={5}
              maxLength={1000}
              placeholder="Alasan perubahan"
              aria-label="Alasan perubahan"
            />
            <SubmitButton className="btn-ghost btn-sm">Simpan</SubmitButton>
          </ActionForm>
          {inst.payments.length === 0 && installmentCount > 1 && (
            <ActionForm action={deleteInstallmentAction} className="mt-3 border-t border-line pt-3">
              <input type="hidden" name="installmentId" value={inst.id} />
              <input
                name="reason"
                className="input mt-2"
                required
                minLength={5}
                maxLength={1000}
                placeholder="Alasan perubahan"
                aria-label="Alasan perubahan"
              />
              <SubmitButton className="btn-danger btn-sm" pendingText="Menghapus…">
                Hapus termin “{inst.label}”
              </SubmitButton>
            </ActionForm>
          )}
        </details>
      )}
    </li>
  );
}
