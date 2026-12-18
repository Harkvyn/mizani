"use client";

import { useState } from "react";
import { ActionForm, SubmitButton } from "@/components/ActionForm";
import { addExpenseAction } from "@/app/actions/finance";

const KINDS = [
  [
    "OPERASIONAL",
    "Operasional kantor",
    "Sewa, listrik, gaji staff, langganan. Tidak terkait perkara.",
  ],
  ["BIAYA_PERKARA", "Biaya perkara", "Biaya sidang, materai, perjalanan untuk satu perkara."],
  ["FEE_ADVOKAT", "Fee advokat", "Fee yang dibayarkan ke advokat, boleh dikaitkan ke perkara."],
];
const ENTITIES = [
  ["MIZANI", "MIZANI"],
  ["AMP", "Agung Muji & Partners"],
  ["PAHAM", "PAHAM Indonesia"],
];

export function ExpenseForm({ cases, lawyers, today }) {
  const [kind, setKind] = useState("OPERASIONAL");
  const [entity, setEntity] = useState("MIZANI");
  const [caseId, setCaseId] = useState("");

  function pickCase(id) {
    setCaseId(id);
    const c = cases.find((x) => x.id === id);
    if (c) setEntity(c.entity);
  }

  return (
    <ActionForm action={addExpenseAction} resetOnSuccess className="panel space-y-4 p-5">
      <fieldset>
        <legend className="label">Jenis pengeluaran</legend>
        <div className="grid gap-2 md:grid-cols-3">
          {KINDS.map(([v, l, n]) => (
            <label
              key={v}
              className={`flex cursor-pointer gap-3 rounded-md border px-3 py-2.5 ${kind === v ? "border-accent bg-accent-soft" : "border-line bg-surface"}`}
            >
              <input
                type="radio"
                name="kind"
                value={v}
                checked={kind === v}
                onChange={() => setKind(v)}
                className="mt-1 accent-[var(--accent)]"
              />
              <span>
                <span className="block text-sm font-medium">{l}</span>
                <span className="text-xs text-muted">{n}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {kind !== "OPERASIONAL" && (
          <div className="lg:col-span-2">
            <label htmlFor="caseId" className="label">
              Perkara {kind === "FEE_ADVOKAT" && "(opsional)"}
            </label>
            <select
              id="caseId"
              name="caseId"
              className="input"
              value={caseId}
              onChange={(e) => pickCase(e.target.value)}
            >
              <option value="">
                {kind === "FEE_ADVOKAT" ? "Tidak terkait perkara" : "Pilih perkara"}
              </option>
              {cases.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.code} · {c.title}
                </option>
              ))}
            </select>
          </div>
        )}
        {kind === "FEE_ADVOKAT" && (
          <div className="lg:col-span-2">
            <label htmlFor="lawyerId" className="label">
              Advokat penerima
            </label>
            <select id="lawyerId" name="lawyerId" className="input" defaultValue="">
              <option value="">Pilih advokat</option>
              {lawyers.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
            </select>
          </div>
        )}
        <div>
          <label htmlFor="entity" className="label">
            Entitas
          </label>
          <select
            id="entity"
            name="entity"
            className="input"
            value={entity}
            onChange={(e) => setEntity(e.target.value)}
          >
            {ENTITIES.map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="date" className="label">
            Tanggal
          </label>
          <input id="date" name="date" type="date" className="input" defaultValue={today} />
        </div>
        <div>
          <label htmlFor="amount" className="label">
            Nominal
          </label>
          <input
            id="amount"
            name="amount"
            inputMode="numeric"
            className="input num"
            placeholder="Rp"
          />
        </div>
        <div className="sm:col-span-2 lg:col-span-1">
          <label htmlFor="note" className="label">
            Keterangan
          </label>
          <input
            id="note"
            name="note"
            className="input"
            placeholder="Contoh: Sewa kantor Oktober"
          />
        </div>
      </div>
      <SubmitButton>Catat pengeluaran</SubmitButton>
    </ActionForm>
  );
}
