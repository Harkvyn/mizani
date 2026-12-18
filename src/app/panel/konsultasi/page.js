import Link from "next/link";
import { prisma } from "@/lib/db";
import { requireStaff } from "@/lib/session";
import { CHANNEL_LABEL } from "@/lib/config";
import { formatShortDate, formatTime } from "@/lib/time";
import { PageHeader } from "@/components/PageHeader";
import { UrgencyChip, ConsultStatusChip } from "@/components/Chips";
import { Empty } from "@/components/Empty";

export const metadata = { title: "Consultations" };

const FILTERS = {
  aktif: { label: "Active", where: { status: { in: ["BARU", "TERJADWAL"] } } },
  tindakan: {
    label: "Needs action",
    where: { OR: [{ flagged: true }, { assignedToId: null, status: "BARU" }] },
  },
  selesai: { label: "Completed", where: { status: "SELESAI" } },
  ditutup: { label: "Cancelled / no-show", where: { status: { in: ["BATAL", "TIDAK_HADIR"] } } },
  semua: { label: "All", where: {} },
};

export default async function KonsultasiList({ searchParams }) {
  const user = await requireStaff(["ADMIN", "ADVOKAT", "STAFF"]);
  const sp = await searchParams;
  const filter = FILTERS[sp.f] ? sp.f : "aktif";
  const mine = user.role === "ADVOKAT" && sp.milik !== "semua";
  const q = (sp.q || "").trim();

  const rows = await prisma.consultation.findMany({
    where: {
      ...FILTERS[filter].where,
      ...(mine ? { assignedToId: user.id } : {}),
      ...(q
        ? {
            AND: [
              {
                OR: [
                  { contactName: { contains: q, mode: "insensitive" } },
                  { code: { contains: q, mode: "insensitive" } },
                  { contactPhone: { contains: q } },
                ],
              },
            ],
          }
        : {}),
    },
    include: { area: true, assignedTo: true, appointment: true },
    orderBy: [{ createdAt: "desc" }],
    take: 200,
  });

  const link = (params) =>
    `/panel/konsultasi?${new URLSearchParams({ f: filter, ...(q ? { q } : {}), ...(sp.milik ? { milik: sp.milik } : {}), ...params })}`;

  return (
    <div className="max-w-6xl">
      <PageHeader
        title="Consultations"
        description="Pengajuan dari client, jadwal, dan advokat yang menangani."
      />

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <nav className="flex flex-wrap gap-1" aria-label="Filter status">
          {Object.entries(FILTERS).map(([k, v]) => (
            <Link
              key={k}
              href={link({ f: k })}
              aria-current={filter === k ? "page" : undefined}
              className={`rounded-md px-3 py-1.5 text-sm ${filter === k ? "bg-accent text-on-ink" : "text-muted hover:bg-surface hover:text-ink"}`}
            >
              {v.label}
            </Link>
          ))}
        </nav>
        <form className="flex gap-2" action="/panel/konsultasi">
          <input type="hidden" name="f" value={filter} />
          <input
            name="q"
            defaultValue={q}
            placeholder="Cari nama, kode, atau nomor"
            className="input w-56 py-1.5"
            aria-label="Cari"
          />
          <button className="btn-ghost btn-sm">Search</button>
        </form>
      </div>
      {user.role === "ADVOKAT" && (
        <p className="mb-3 text-sm text-muted">
          {mine ? "Menampilkan konsultasi Anda. " : "Menampilkan semua advokat. "}
          <Link
            href={link({ milik: mine ? "semua" : "saya" })}
            className="text-ink underline underline-offset-4"
          >
            {mine ? "Show all" : "Mine only"}
          </Link>
        </p>
      )}

      <div className="panel overflow-x-auto">
        {rows.length === 0 ? (
          <Empty title="Tidak ada konsultasi di filter ini">
            {q ? "Coba kata kunci lain." : "Pengajuan baru dari client akan muncul di sini."}
          </Empty>
        ) : (
          <>
            <ul className="divide-y divide-line md:hidden">
              {rows.map((c) => (
                <li key={c.id}>
                  <Link
                    href={`/panel/konsultasi/${c.id}`}
                    className="block px-4 py-3 hover:bg-paper"
                  >
                    <span className="flex items-start justify-between gap-3">
                      <span className="font-medium">{c.contactName}</span>
                      <span className="flex shrink-0 gap-1.5">
                        {c.urgency === "MENDESAK" && <UrgencyChip urgency="MENDESAK" />}
                        <ConsultStatusChip status={c.status} />
                      </span>
                    </span>
                    <span className="mt-0.5 block text-sm text-muted">
                      {c.area.name} · {CHANNEL_LABEL[c.channel]}
                    </span>
                    <span className="num mt-1 block text-sm">
                      {c.appointment?.status === "AKTIF"
                        ? `${formatShortDate(c.appointment.startAt)} · ${formatTime(c.appointment.startAt)}–${formatTime(c.appointment.endAt)}`
                        : c.channel === "WHATSAPP"
                          ? "Antrean WhatsApp"
                          : "Belum dijadwalkan"}
                      {" · "}
                      {c.assignedTo?.name || <span className="text-warn">Belum ada advokat</span>}
                    </span>
                    {c.flagged && (
                      <span className="mt-1 block text-xs text-warn">{c.flagReason}</span>
                    )}
                  </Link>
                </li>
              ))}
            </ul>
            <table className="data-table hidden min-w-[760px] md:table">
              <thead>
                <tr>
                  <th>Client</th>
                  <th>Bidang</th>
                  <th>Jadwal</th>
                  <th>Advokat</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((c) => (
                  <tr key={c.id} className="hover:bg-paper">
                    <td>
                      <Link
                        href={`/panel/konsultasi/${c.id}`}
                        className="font-medium hover:underline"
                      >
                        {c.contactName}
                      </Link>
                      <div className="num text-xs text-muted">{c.code}</div>
                    </td>
                    <td>
                      {c.area.name}
                      <div className="text-xs text-muted">{CHANNEL_LABEL[c.channel]}</div>
                    </td>
                    <td className="num">
                      {c.appointment?.status === "AKTIF" ? (
                        <>
                          {formatShortDate(c.appointment.startAt)}
                          <div className="text-xs text-muted">
                            {formatTime(c.appointment.startAt)}–{formatTime(c.appointment.endAt)}
                          </div>
                        </>
                      ) : (
                        <span className="text-muted">
                          {c.channel === "WHATSAPP" ? "WhatsApp" : "—"}
                        </span>
                      )}
                    </td>
                    <td>{c.assignedTo?.name || <span className="text-warn">Belum ada</span>}</td>
                    <td>
                      <div className="flex flex-wrap gap-1.5">
                        {c.urgency === "MENDESAK" && <UrgencyChip urgency="MENDESAK" />}
                        <ConsultStatusChip status={c.status} />
                      </div>
                      {c.flagged && <div className="mt-1 text-xs text-warn">{c.flagReason}</div>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        )}
      </div>
    </div>
  );
}
