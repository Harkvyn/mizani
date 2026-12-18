import Link from "next/link";
import { requireStaff } from "@/lib/session";
import { prisma } from "@/lib/db";
import { PageHeader } from "@/components/PageHeader";
import { formatDate, formatTime } from "@/lib/time";

export const metadata = { title: "Riwayat perubahan" };

export default async function AuditPage({ searchParams }) {
  await requireStaff(["ADMIN"]);
  const sp = await searchParams;
  const entity = [
    "Case",
    "Document",
    "Expense",
    "TimelineEntry",
    "Installment",
    "Payment",
    "Proposal",
    "User",
  ].includes(sp.entity)
    ? sp.entity
    : null;
  const rows = await prisma.auditLog.findMany({
    where: { ...(entity ? { entity } : {}), ...(sp.caseId ? { caseId: String(sp.caseId) } : {}) },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    ...(sp.cursor ? { cursor: { id: String(sp.cursor) }, skip: 1 } : {}),
    take: 51,
  });
  const next = rows.length > 50;
  const logs = rows.slice(0, 50);
  return (
    <div className="max-w-5xl space-y-5">
      <PageHeader
        title="Riwayat perubahan"
        description="Pelaku, waktu, alasan, dan nilai sebelum/sesudah perubahan. Riwayat hanya dapat dibaca oleh Admin."
      />
      <form className="flex flex-wrap items-end gap-3">
        <label className="label">
          Jenis data
          <select name="entity" className="input mt-1" defaultValue={entity || ""}>
            <option value="">Semua</option>
            {[
              "Case",
              "Document",
              "Expense",
              "TimelineEntry",
              "Installment",
              "Payment",
              "Proposal",
              "User",
            ].map((e) => (
              <option key={e}>{e}</option>
            ))}
          </select>
        </label>
        <label className="label">
          ID perkara
          <input name="caseId" className="input mt-1" defaultValue={sp.caseId || ""} />
        </label>
        <button className="btn-primary btn-sm">Filter</button>
      </form>
      <ul className="panel divide-y divide-line">
        {logs.length === 0 && (
          <li className="p-5 text-sm text-muted">
            Belum ada perubahan tercatat. Riwayat dimulai setelah pembaruan ini dipasang.
          </li>
        )}
        {logs.map((log) => (
          <li key={log.id} className="space-y-2 p-5 text-sm">
            <p className="font-semibold">
              {log.actorName} · {log.actorRole} · {log.action} {log.entity}
            </p>
            <p className="text-muted">
              {formatDate(log.createdAt)} {formatTime(log.createdAt)} WIB · {log.entityId}
            </p>
            <p>Alasan: {log.reason}</p>
            <p className="text-xs text-muted">ID pelaku: {log.actorId}</p>
            {log.caseId && (
              <Link className="underline" href={`/panel/perkara/${log.caseId}`}>
                Lihat perkara
              </Link>
            )}
            <details>
              <summary className="cursor-pointer">Nilai sebelum dan sesudah</summary>
              <div className="mt-2 grid gap-3 sm:grid-cols-2">
                {[
                  ["Sebelum", log.before],
                  ["Sesudah", log.after],
                ].map(([title, value]) => (
                  <div key={title}>
                    <p className="font-medium">{title}</p>
                    <pre className="max-h-80 overflow-auto rounded bg-paper p-3 text-xs whitespace-pre-wrap break-all">
                      {JSON.stringify(value, null, 2)}
                    </pre>
                  </div>
                ))}
              </div>
            </details>
          </li>
        ))}
      </ul>
      {next && (
        <Link
          className="btn-ghost"
          href={`/panel/riwayat?${new URLSearchParams({ ...(entity ? { entity } : {}), ...(sp.caseId ? { caseId: sp.caseId } : {}), cursor: logs.at(-1).id })}`}
        >
          Riwayat lebih lama
        </Link>
      )}
    </div>
  );
}
