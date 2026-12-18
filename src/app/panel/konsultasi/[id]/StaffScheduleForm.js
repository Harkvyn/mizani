"use client";

import { useEffect, useState, useTransition } from "react";
import { ActionForm, SubmitButton } from "@/components/ActionForm";
import { staffScheduleAction, suggestSlotsAction } from "@/app/actions/consultation";

const DURATIONS = [
  [30, "30 menit"],
  [60, "1 jam"],
  [120, "2 jam"],
];

// iso → { date: "YYYY-MM-DD", time: "HH:MM" } dalam WIB
function toWibFields(iso) {
  const d = new Date(new Date(iso).getTime() + 7 * 3600 * 1000).toISOString();
  return { date: d.slice(0, 10), time: d.slice(11, 16) };
}

export function StaffScheduleForm({ consultationId, lawyers, initial, usesSlot, canReassign }) {
  const [lawyerId, setLawyerId] = useState(initial.lawyerId || "");
  const [duration, setDuration] = useState(initial.durationMin || 30);
  const [date, setDate] = useState(initial.date || "");
  const [time, setTime] = useState(initial.time || "");
  const [groups, setGroups] = useState([]);
  const [slotError, setSlotError] = useState(false);
  const [retry, setRetry] = useState(0);
  const [loading, startLoading] = useTransition();

  useEffect(() => {
    if (!usesSlot || !lawyerId) {
      setGroups([]);
      return;
    }
    let cancelled = false;
    startLoading(async () => {
      try {
        const res = await suggestSlotsAction({ consultationId, lawyerId, durationMin: duration });
        if (!cancelled) {
          setGroups(res);
          setSlotError(false);
        }
      } catch {
        // Saran slot hanya bantuan; jadwal tetap bisa diisi manual
        if (!cancelled) {
          setGroups([]);
          setSlotError(true);
        }
      }
    });
    return () => {
      cancelled = true;
    };
  }, [consultationId, lawyerId, duration, usesSlot, retry]);

  return (
    <ActionForm action={staffScheduleAction} className="space-y-4">
      <input type="hidden" name="consultationId" value={consultationId} />
      {!canReassign && <input type="hidden" name="lawyerId" value={lawyerId} />}
      {canReassign && (
        <div>
          <label htmlFor="lawyerId" className="label">
            Advokat
          </label>
          <select
            id="lawyerId"
            name="lawyerId"
            className="input"
            value={lawyerId}
            onChange={(e) => setLawyerId(e.target.value)}
          >
            <option value="">Pilih advokat</option>
            {lawyers.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name}
                {l.matches ? "" : " (bukan bidangnya)"}
              </option>
            ))}
          </select>
          <p className="hint">
            Jika advokat diganti, advokat lama menerima pemberitahuan pembatalan tugas.
          </p>
        </div>
      )}

      {usesSlot && (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="date" className="label">
                Tanggal
              </label>
              <input
                id="date"
                name="date"
                type="date"
                className="input"
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            </div>
            <div>
              <label htmlFor="time" className="label">
                Jam (WIB)
              </label>
              <input
                id="time"
                name="time"
                type="time"
                step={1800}
                className="input"
                value={time}
                onChange={(e) => setTime(e.target.value)}
              />
            </div>
            <div>
              <label htmlFor="durationMin" className="label">
                Durasi
              </label>
              <select
                id="durationMin"
                name="durationMin"
                className="input"
                value={duration}
                onChange={(e) => setDuration(Number(e.target.value))}
              >
                {DURATIONS.map(([v, l]) => (
                  <option key={v} value={v}>
                    {l}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <p className="text-sm font-medium">Slot kosong 7 hari ke depan</p>
            {loading ? (
              <p className="hint">Memuat slot…</p>
            ) : slotError ? (
              <p className="hint">
                Slot kosong gagal dimuat.{" "}
                <button
                  type="button"
                  onClick={() => setRetry((n) => n + 1)}
                  className="font-medium text-ink underline underline-offset-4"
                >
                  Coba lagi
                </button>{" "}
                atau isi tanggal dan jam secara manual.
              </p>
            ) : groups.length === 0 ? (
              <p className="hint">
                {lawyerId
                  ? "Tidak ada slot kosong. Jadwal di luar jam kerja tetap bisa diisi manual."
                  : "Pilih advokat untuk melihat slot kosong."}
              </p>
            ) : (
              <div className="mt-2 max-h-56 space-y-3 overflow-y-auto">
                {groups.map((g) => (
                  <div key={g.label}>
                    <p className="text-xs text-muted">{g.label}</p>
                    <div className="mt-1 flex flex-wrap gap-1.5">
                      {g.slots.map((s) => {
                        const f = toWibFields(s.iso);
                        const active = f.date === date && f.time === time;
                        return (
                          <button
                            key={s.iso}
                            type="button"
                            onClick={() => {
                              setDate(f.date);
                              setTime(f.time);
                            }}
                            aria-pressed={active}
                            className={`num rounded border px-2 py-1 text-xs ${active ? "border-accent bg-accent text-on-ink" : "border-line-strong hover:border-accent"}`}
                          >
                            {s.time}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}
      {!usesSlot && <input type="hidden" name="durationMin" value={30} />}

      <SubmitButton>Simpan perubahan</SubmitButton>
    </ActionForm>
  );
}
