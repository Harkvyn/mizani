"use client";

import { useState } from "react";
import { ActionForm, SubmitButton } from "@/components/ActionForm";
import { saveProposalAction } from "@/app/actions/case/proposals";

import { INSTALLMENT_KIND_LABEL } from "@/lib/config";

const digits = (s) => String(s || "").replace(/\D/g, "");
const fmt = (s) => (digits(s) ? Number(digits(s)).toLocaleString("id-ID") : "");

function preset(name, total) {
  const t = Number(digits(total)) || 0;
  if (name === "lunas")
    return [{ kind: "LUNAS", label: "Pembayaran penuh", amount: String(t || ""), dueDate: "" }];
  if (name === "dp") {
    const dp = Math.round(t * 0.5);
    return [
      { kind: "DP", label: "DP 50%", amount: String(dp || ""), dueDate: "" },
      { kind: "PELUNASAN", label: "Pelunasan", amount: String(t - dp || ""), dueDate: "" },
    ];
  }
  const part = Math.round(t / 3);
  return [1, 2, 3].map((n) => ({
    kind: "TERMIN",
    label: `Termin ${n}`,
    amount: String(n === 3 ? t - part * 2 : part) || "",
    dueDate: "",
  }));
}

export function ProposalBuilder({ caseId, initial }) {
  const [scope, setScope] = useState(initial?.scope || "");
  const [contract, setContract] = useState("");
  const [items, setItems] = useState(
    initial?.items?.length
      ? initial.items
      : [{ kind: "LUNAS", label: "Pembayaran penuh", amount: "", dueDate: "" }],
  );
  const total = items.reduce((s, it) => s + (Number(digits(it.amount)) || 0), 0);
  const hasSuccessFee = items.some((it) => it.kind === "SUCCESS_FEE");

  const update = (i, patch) =>
    setItems((xs) => xs.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  const applyPreset = (name) => {
    const fee = items.filter((it) => it.kind === "SUCCESS_FEE");
    setItems([...preset(name, contract || total), ...fee]);
  };

  return (
    <ActionForm action={saveProposalAction} className="space-y-5">
      <input type="hidden" name="caseId" value={caseId} />
      <input
        type="hidden"
        name="items"
        value={JSON.stringify(items.map((it) => ({ ...it, amount: digits(it.amount) })))}
      />
      <div>
        <label htmlFor="scope" className="label">
          Ruang lingkup layanan
        </label>
        <textarea
          id="scope"
          name="scope"
          rows={4}
          className="input"
          value={scope}
          onChange={(e) => setScope(e.target.value)}
          placeholder="Uraian jasa hukum yang diberikan, tahapan, dan hal yang tidak termasuk."
        />
      </div>

      <div className="rounded-md border border-line bg-paper p-4">
        <p className="text-sm font-medium">Skema pembayaran</p>
        <div className="mt-3 flex flex-wrap items-end gap-2">
          <div>
            <label htmlFor="contract" className="hint mt-0 mb-1 block">
              Nilai jasa (untuk mengisi otomatis)
            </label>
            <input
              id="contract"
              inputMode="numeric"
              className="input num w-44 py-1.5"
              placeholder="Rp"
              value={fmt(contract)}
              onChange={(e) => setContract(digits(e.target.value))}
            />
          </div>
          <button type="button" className="btn-ghost btn-sm" onClick={() => applyPreset("lunas")}>
            Lunas sekali bayar
          </button>
          <button type="button" className="btn-ghost btn-sm" onClick={() => applyPreset("dp")}>
            DP 50% + Pelunasan
          </button>
          <button type="button" className="btn-ghost btn-sm" onClick={() => applyPreset("termin")}>
            3 termin
          </button>
          {!hasSuccessFee && (
            <button
              type="button"
              className="btn-ghost btn-sm"
              onClick={() =>
                setItems((xs) => [
                  ...xs,
                  { kind: "SUCCESS_FEE", label: "Success fee", amount: "", dueDate: "" },
                ])
              }
            >
              + Success fee
            </button>
          )}
        </div>
      </div>

      <div className="space-y-3">
        {items.map((it, i) => (
          <div
            key={i}
            className="grid gap-2 rounded-md border border-line p-3 sm:grid-cols-[9rem_1fr_9rem_9rem_auto] sm:items-end"
          >
            <div>
              <label className="hint mt-0 mb-1 block" htmlFor={`k${i}`}>
                Jenis
              </label>
              <select
                id={`k${i}`}
                className="input py-1.5"
                value={it.kind}
                onChange={(e) => update(i, { kind: e.target.value })}
              >
                {Object.entries(INSTALLMENT_KIND_LABEL).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="hint mt-0 mb-1 block" htmlFor={`l${i}`}>
                Keterangan
              </label>
              <input
                id={`l${i}`}
                className="input py-1.5"
                value={it.label}
                onChange={(e) => update(i, { label: e.target.value })}
              />
            </div>
            <div>
              <label className="hint mt-0 mb-1 block" htmlFor={`a${i}`}>
                Nominal
              </label>
              <input
                id={`a${i}`}
                inputMode="numeric"
                className="input num py-1.5"
                placeholder={it.kind === "SUCCESS_FEE" ? "Bisa diisi nanti" : "Rp"}
                value={fmt(it.amount)}
                onChange={(e) => update(i, { amount: digits(e.target.value) })}
              />
            </div>
            <div>
              <label className="hint mt-0 mb-1 block" htmlFor={`d${i}`}>
                Jatuh tempo
              </label>
              <input
                id={`d${i}`}
                type="date"
                className="input py-1.5"
                value={it.dueDate || ""}
                onChange={(e) => update(i, { dueDate: e.target.value })}
              />
            </div>
            <button
              type="button"
              className="px-2 py-1.5 text-sm text-muted hover:text-urgent disabled:opacity-40"
              disabled={items.length === 1}
              onClick={() => setItems((xs) => xs.filter((_, j) => j !== i))}
              aria-label={`Hapus ${it.label}`}
            >
              Hapus
            </button>
          </div>
        ))}
        <button
          type="button"
          className="text-sm text-ink underline underline-offset-4"
          onClick={() =>
            setItems((xs) => [
              ...xs,
              { kind: "TERMIN", label: `Termin ${xs.length + 1}`, amount: "", dueDate: "" },
            ])
          }
        >
          Tambah baris
        </button>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
        <p className="text-sm">
          Total <span className="num text-lg font-semibold">Rp{total.toLocaleString("id-ID")}</span>
          {hasSuccessFee && (
            <span className="hint ml-2">belum termasuk success fee yang kosong</span>
          )}
        </p>
        <SubmitButton>Simpan draf</SubmitButton>
      </div>
    </ActionForm>
  );
}
