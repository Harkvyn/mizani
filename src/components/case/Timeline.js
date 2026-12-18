import { TIMELINE_STATUS_LABEL } from "@/lib/config";
import { formatDate, dateKey } from "@/lib/time";
import { ActionForm, SubmitButton } from "@/components/ActionForm";
import { Chip } from "@/components/Chips";
import { Empty } from "@/components/Empty";
import { addTimelineAction, updateTimelineAction } from "@/app/actions/case/timeline";

const TONE = { RENCANA: "neutral", BERJALAN: "warn", SELESAI: "ok" };
const NEXT = { RENCANA: "BERJALAN", BERJALAN: "SELESAI" };

// mode: "staff" | "client" | "readonly"
export function Timeline({ caseId, entries, mode }) {
  const sorted = [...entries].sort((a, b) => a.date - b.date || a.createdAt - b.createdAt);
  return (
    <div className="space-y-6">
      {mode === "staff" && (
        <ActionForm action={addTimelineAction} resetOnSuccess className="panel space-y-4 p-5">
          <input type="hidden" name="caseId" value={caseId} />
          <div className="grid gap-4 sm:grid-cols-[10rem_1fr_10rem]">
            <div>
              <label htmlFor="tdate" className="label">
                Tanggal
              </label>
              <input
                id="tdate"
                name="date"
                type="date"
                className="input"
                defaultValue={dateKey(new Date())}
              />
            </div>
            <div>
              <label htmlFor="ttitle" className="label">
                Tahapan
              </label>
              <input
                id="ttitle"
                name="title"
                className="input"
                placeholder="Contoh: Somasi pertama dikirim"
              />
            </div>
            <div>
              <label htmlFor="tstatus" className="label">
                Status
              </label>
              <select id="tstatus" name="status" className="input" defaultValue="RENCANA">
                {Object.entries(TIMELINE_STATUS_LABEL).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label htmlFor="tnote" className="label">
              Catatan (opsional)
            </label>
            <textarea id="tnote" name="note" rows={2} className="input" />
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="visible" className="accent-[var(--accent)]" />
            Tampilkan ke client
          </label>
          <SubmitButton>Tambah tahapan</SubmitButton>
        </ActionForm>
      )}

      {sorted.length === 0 ? (
        <div className="panel">
          <Empty title="Belum ada tahapan">
            {mode === "client"
              ? "Advokat akan memperbarui perkembangan perkara di sini."
              : "Catat setiap tahapan penanganan perkara."}
          </Empty>
        </div>
      ) : (
        <ol className="relative space-y-0 border-l border-line-strong pl-6">
          {sorted.map((e) => (
            <li key={e.id} className="relative pb-6 last:pb-0">
              <span
                aria-hidden
                className={`absolute top-1.5 -left-[1.82rem] h-2.5 w-2.5 rounded-full border-2 border-paper ${
                  e.status === "SELESAI"
                    ? "bg-ok"
                    : e.status === "BERJALAN"
                      ? "bg-warn"
                      : "bg-line-strong"
                }`}
              />
              <div className="flex flex-wrap items-center gap-2">
                <p className="num text-sm text-muted">
                  {formatDate(e.date, { weekday: undefined, timeZone: "UTC" })}
                </p>
                <Chip tone={TONE[e.status]}>{TIMELINE_STATUS_LABEL[e.status]}</Chip>
                {mode === "staff" && !e.visibleToClient && <Chip>Internal</Chip>}
              </div>
              <p className="mt-1 font-medium">{e.title}</p>
              {e.note && <p className="mt-0.5 text-sm whitespace-pre-line text-muted">{e.note}</p>}
              {mode === "staff" && (
                <div className="mt-2 flex flex-wrap gap-3 text-xs">
                  {NEXT[e.status] && (
                    <ActionForm action={updateTimelineAction}>
                      <input type="hidden" name="entryId" value={e.id} />
                      <input type="hidden" name="status" value={NEXT[e.status]} />
                      <input
                        name="reason"
                        className="input mt-2"
                        required
                        minLength={5}
                        maxLength={1000}
                        placeholder="Alasan perubahan"
                        aria-label="Alasan perubahan"
                      />
                      <SubmitButton className="text-muted hover:text-ink">
                        Tandai {TIMELINE_STATUS_LABEL[NEXT[e.status]].toLowerCase()}
                      </SubmitButton>
                    </ActionForm>
                  )}
                  <ActionForm action={updateTimelineAction}>
                    <input type="hidden" name="entryId" value={e.id} />
                    <input type="hidden" name="visible" value={e.visibleToClient ? "0" : "1"} />
                    <input
                      name="reason"
                      className="input mt-2"
                      required
                      minLength={5}
                      maxLength={1000}
                      placeholder="Alasan perubahan"
                      aria-label="Alasan perubahan"
                    />
                    <SubmitButton className="text-muted hover:text-ink">
                      {e.visibleToClient ? "Sembunyikan dari client" : "Tampilkan ke client"}
                    </SubmitButton>
                  </ActionForm>
                  <ActionForm action={updateTimelineAction}>
                    <input type="hidden" name="entryId" value={e.id} />
                    <input type="hidden" name="delete" value="1" />
                    <input
                      name="reason"
                      className="input mt-2"
                      required
                      minLength={5}
                      maxLength={1000}
                      placeholder="Alasan perubahan"
                      aria-label="Alasan perubahan"
                    />
                    <SubmitButton className="text-muted hover:text-urgent">Arsipkan</SubmitButton>
                  </ActionForm>
                </div>
              )}
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
