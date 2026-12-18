import { DOCUMENT_CATEGORIES } from "@/lib/config";
import { formatShortDate } from "@/lib/time";
import { ActionForm, SubmitButton } from "@/components/ActionForm";
import { Chip } from "@/components/Chips";
import { Empty } from "@/components/Empty";
import { uploadDocumentAction, toggleDocumentShareAction } from "@/app/actions/case/documents";

function size(n) {
  return n > 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.ceil(n / 1024)} KB`;
}

// mode: "staff" | "client" | "readonly"
export function Documents({ caseId, documents, mode }) {
  return (
    <div className="space-y-6">
      {mode !== "readonly" && (
        <ActionForm action={uploadDocumentAction} resetOnSuccess className="panel space-y-4 p-5">
          <input type="hidden" name="caseId" value={caseId} />
          <div className="grid gap-4 sm:grid-cols-[1fr_12rem]">
            <div>
              <label htmlFor="file" className="label">
                File
              </label>
              <input
                id="file"
                name="file"
                type="file"
                className="input py-2 file:mr-3 file:rounded file:border-0 file:bg-paper file:px-2 file:py-1 file:text-sm"
              />
              <p className="hint">PDF, gambar, Word, atau Excel. Maksimal 10 MB.</p>
            </div>
            <div>
              <label htmlFor="category" className="label">
                Kategori
              </label>
              <select id="category" name="category" className="input" defaultValue="Bukti">
                {DOCUMENT_CATEGORIES.filter((c) => c !== "Bukti transfer").map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </div>
          </div>
          {mode === "staff" && (
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" name="shared" className="accent-[var(--accent)]" />
              Bagikan ke client
            </label>
          )}
          <SubmitButton pendingText="Mengunggah…">Unggah dokumen</SubmitButton>
        </ActionForm>
      )}

      <div className="panel overflow-x-auto">
        {documents.length === 0 ? (
          <Empty title="Belum ada dokumen">
            {mode === "client"
              ? "Unggah dokumen pendukung agar advokat bisa menelaahnya."
              : "Dokumen dari client dan petugas akan tampil di sini."}
          </Empty>
        ) : (
          <table className="data-table min-w-[560px]">
            <thead>
              <tr>
                <th>Dokumen</th>
                <th>Kategori</th>
                <th>Diunggah</th>
                {mode === "staff" && <th>Akses client</th>}
              </tr>
            </thead>
            <tbody>
              {documents.map((d) => (
                <tr key={d.id}>
                  <td>
                    <a
                      href={`/api/files/${d.id}?lihat`}
                      target="_blank"
                      rel="noreferrer"
                      className="font-medium break-all hover:underline"
                    >
                      {d.filename}
                    </a>
                    <div className="text-xs text-muted">
                      {size(d.size)} ·{" "}
                      <a href={`/api/files/${d.id}`} className="hover:text-ink">
                        Unduh
                      </a>
                    </div>
                  </td>
                  <td>{d.category}</td>
                  <td className="whitespace-nowrap">
                    {formatShortDate(d.createdAt)}
                    <div className="text-xs text-muted">{d.uploader.name || d.uploader.email}</div>
                  </td>
                  {mode === "staff" && (
                    <td>
                      <form action={toggleDocumentShareAction} className="flex items-center gap-2">
                        <input type="hidden" name="documentId" value={d.id} />
                        <input type="hidden" name="shared" value={d.sharedWithClient ? "0" : "1"} />
                        <Chip tone={d.sharedWithClient ? "accent" : "neutral"}>
                          {d.sharedWithClient ? "Dibagikan" : "Internal"}
                        </Chip>
                        <button className="text-xs text-muted underline-offset-4 hover:text-ink hover:underline">
                          {d.sharedWithClient ? "Jadikan internal" : "Bagikan"}
                        </button>
                      </form>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
