"use client";

import { useState } from "react";
import { ActionForm, SubmitButton } from "@/components/ActionForm";

// groups: [{ label, slots: [{ iso, time }] }]
export function SlotPicker({ action, consultationId, groups, submitLabel = "Simpan jadwal baru" }) {
  const [picked, setPicked] = useState(null);
  if (groups.length === 0) {
    return <p className="text-sm text-muted">Tidak ada slot kosong dalam dua minggu ke depan.</p>;
  }
  return (
    <ActionForm action={action}>
      <input type="hidden" name="consultationId" value={consultationId} />
      <input type="hidden" name="start" value={picked || ""} />
      <div className="max-h-[26rem] space-y-5 overflow-y-auto pr-1">
        {groups.map((g) => (
          <fieldset key={g.label}>
            <legend className="mb-2 text-sm font-medium text-ink">{g.label}</legend>
            <div className="flex flex-wrap gap-2">
              {g.slots.map((s) => (
                <button
                  key={s.iso}
                  type="button"
                  aria-pressed={picked === s.iso}
                  onClick={() => setPicked(s.iso)}
                  className={`num rounded-md border px-3 py-1.5 text-sm ${
                    picked === s.iso
                      ? "border-accent bg-accent text-on-ink"
                      : "border-line-strong bg-surface text-ink hover:border-accent"
                  }`}
                >
                  {s.time}
                </button>
              ))}
            </div>
          </fieldset>
        ))}
      </div>
      <div className="mt-5">
        <SubmitButton className="btn-primary" disabled={!picked}>
          {submitLabel}
        </SubmitButton>
      </div>
    </ActionForm>
  );
}
