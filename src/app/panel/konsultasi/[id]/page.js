import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireStaff } from "@/lib/session";
import { CHANNEL_LABEL, DOC_STATUS_LABEL, OFFICE } from "@/lib/config";
import { formatRange, formatShortDate, formatTime, dateKey, wibParts } from "@/lib/time";
import { UrgencyChip, ConsultStatusChip } from "@/components/Chips";
import { ActionForm, SubmitButton } from "@/components/ActionForm";
import { StaffScheduleForm } from "./StaffScheduleForm";
import {
  setStatusAction,
  saveNoteAction,
  markWhatsappContactedAction,
} from "@/app/actions/consultation";

export default async function ConsultDetail({ params }) {
  const { id } = await params;
  const user = await requireStaff(["ADMIN", "ADVOKAT", "STAFF"]);
  const c = await prisma.consultation.findUnique({
    where: { id },
    include: {
      area: true,
      client: true,
      assignedTo: true,
      appointment: true,
      case: true,
      logs: { orderBy: { createdAt: "desc" } },
    },
  });
  if (!c) notFound();

  const lawyers = await prisma.user.findMany({
    where: { role: "ADVOKAT", active: true },
    include: { areas: true },
    orderBy: { name: "asc" },
  });
  const logUsers = await prisma.user.findMany({
    where: { id: { in: c.logs.map((l) => l.byUserId).filter(Boolean) } },
    select: { id: true, name: true },
  });
  const nameOf = Object.fromEntries(logUsers.map((u) => [u.id, u.name]));

  const canEdit = user.role !== "ADVOKAT" || c.assignedToId === user.id;
  const canReassign = ["ADMIN", "STAFF"].includes(user.role);
  const open = ["BARU", "TERJADWAL"].includes(c.status);
  const appt = c.appointment?.status === "AKTIF" ? c.appointment : null;
  const usesSlot = c.channel !== "WHATSAPP";

  const initial = {
    lawyerId: c.assignedToId,
    durationMin: appt?.durationMin || 30,
    date: appt ? dateKey(appt.startAt) : "",
    time: appt
      ? `${String(Math.floor(wibParts(appt.startAt).minutes / 60)).padStart(2, "0")}:${String(wibParts(appt.startAt).minutes % 60).padStart(2, "0")}`
      : "",
  };

  return (
    <div className="max-w-5xl">
      <Link href="/panel/konsultasi" className="text-sm text-muted hover:text-ink">
        ← All consultations
      </Link>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <h1 className="text-[1.75rem] font-semibold">{c.contactName}</h1>
        <UrgencyChip urgency={c.urgency} />
        <ConsultStatusChip status={c.status} />
      </div>
      <p className="num mt-1 text-sm text-muted">
        {c.code} · diajukan {formatShortDate(c.createdAt)} {formatTime(c.createdAt)}
      </p>

      {c.flagged && (
        <p role="alert" className="mt-4 rounded-md bg-warn-soft px-4 py-3 text-sm text-warn">
          Perlu ditangani manual: {c.flagReason}
        </p>
      )}

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_22rem]">
        <div className="space-y-6">
          <dl className="panel divide-y divide-line">
            {[
              ["Bidang", c.area.name],
              ["Metode", CHANNEL_LABEL[c.channel]],
              ["Dokumen", DOC_STATUS_LABEL[c.docStatus]],
              ["WhatsApp", c.contactPhone],
              ["Domisili", c.contactCity],
              ["Email", c.client.email],
              ["Advokat", c.assignedTo?.name || "Belum ada"],
              [
                "Jadwal",
                appt
                  ? `${formatRange(appt.startAt, appt.endAt)} (${appt.durationMin} menit)`
                  : usesSlot
                    ? "Belum dijadwalkan"
                    : "Antrean WhatsApp",
              ],
              ...(appt && c.channel === "MEET"
                ? [["Link Meet", appt.meetLink || "Belum ada (hubungkan Google di Pengaturan)"]]
                : []),
              ...(appt && c.channel === "TATAP_MUKA" ? [["Lokasi", OFFICE.address]] : []),
              ...(appt
                ? [
                    [
                      "Digeser",
                      `Otomatis ${appt.autoRescheduleCount}× · oleh client ${appt.clientRescheduleCount}×`,
                    ],
                  ]
                : []),
            ].map(([k, v]) => (
              <div key={k} className="grid gap-1 px-5 py-3 sm:grid-cols-[8rem_1fr]">
                <dt className="text-sm text-muted">{k}</dt>
                <dd className="text-sm break-words">
                  {k === "WhatsApp" ? (
                    <a
                      href={`https://wa.me/${v.replace(/\D/g, "").replace(/^0/, "62")}`}
                      className="underline underline-offset-4"
                    >
                      {v}
                    </a>
                  ) : k === "Link Meet" && String(v).startsWith("http") ? (
                    <a href={v} className="underline underline-offset-4">
                      {v}
                    </a>
                  ) : (
                    v
                  )}
                </dd>
              </div>
            ))}
            <div className="px-5 py-3">
              <dt className="text-sm text-muted">Ringkasan dari client</dt>
              <dd className="mt-1 text-sm whitespace-pre-line">{c.summary}</dd>
            </div>
          </dl>

          <section className="panel p-5">
            <h2 className="font-sans text-sm font-semibold">Catatan internal</h2>
            <p className="hint">
              Hanya terlihat oleh petugas. Misalnya catatan Zoom/Meet atau persiapan tatap muka.
            </p>
            <ActionForm action={saveNoteAction} className="mt-3">
              <input type="hidden" name="consultationId" value={c.id} />
              <textarea
                name="internalNote"
                rows={4}
                className="input"
                defaultValue={c.internalNote || ""}
                disabled={!canEdit}
              />
              {canEdit && (
                <div className="mt-3">
                  <SubmitButton className="btn-ghost btn-sm">Simpan catatan</SubmitButton>
                </div>
              )}
            </ActionForm>
          </section>

          <section>
            <h2 className="font-sans text-sm font-semibold">Riwayat</h2>
            <ol className="mt-3 space-y-2 border-l border-line pl-4">
              {c.logs.map((l) => (
                <li key={l.id} className="text-sm">
                  <span className="num text-muted">
                    {formatShortDate(l.createdAt)} {formatTime(l.createdAt)}
                  </span>{" "}
                  · {l.detail}
                  {l.byUserId && (
                    <span className="text-muted"> · {nameOf[l.byUserId] || "petugas"}</span>
                  )}
                </li>
              ))}
            </ol>
          </section>
        </div>

        <aside className="space-y-6">
          {open && canEdit && (canReassign || usesSlot) && (
            <section className="panel p-5">
              <h2 className="font-sans text-sm font-semibold">
                {canReassign
                  ? usesSlot
                    ? "Atur jadwal & advokat"
                    : "Alihkan advokat"
                  : "Atur jadwal"}
              </h2>
              <div className="mt-4">
                <StaffScheduleForm
                  consultationId={c.id}
                  usesSlot={usesSlot}
                  canReassign={canReassign}
                  initial={initial}
                  lawyers={lawyers.map((l) => ({
                    id: l.id,
                    name: l.name,
                    matches: l.areas.some((a) => a.areaId === c.areaId),
                  }))}
                />
              </div>
            </section>
          )}

          {open && canEdit && !usesSlot && (
            <section className="panel p-5">
              <h2 className="font-sans text-sm font-semibold">WhatsApp</h2>
              <ActionForm action={markWhatsappContactedAction} className="mt-3">
                <input type="hidden" name="consultationId" value={c.id} />
                <SubmitButton className="btn-ghost w-full">Tandai sudah dihubungi</SubmitButton>
              </ActionForm>
            </section>
          )}

          {open && canEdit && usesSlot && (
            <section className="panel p-5">
              <h2 className="font-sans text-sm font-semibold">Tutup konsultasi</h2>
              <ActionForm action={setStatusAction} className="mt-3 space-y-3">
                <input type="hidden" name="consultationId" value={c.id} />
                <select name="status" className="input" defaultValue="SELESAI">
                  <option value="SELESAI">Selesai</option>
                  <option value="TIDAK_HADIR">Client tidak hadir</option>
                  <option value="BATAL">Batalkan (client & advokat diberi tahu)</option>
                </select>
                <SubmitButton className="btn-ghost w-full">Simpan status</SubmitButton>
              </ActionForm>
            </section>
          )}

          {c.status === "SELESAI" && !c.case && ["ADMIN", "ADVOKAT"].includes(user.role) && (
            <section className="panel p-5">
              <h2 className="font-sans text-sm font-semibold">Lanjut ke perkara</h2>
              <p className="hint">
                Jadikan perkara berbayar (dengan Proposal Jasa Hukum) atau Pro Bono.
              </p>
              <Link
                href={`/panel/perkara/baru?konsultasi=${c.id}`}
                className="btn-primary mt-3 w-full"
              >
                Jadikan perkara
              </Link>
            </section>
          )}

          {c.case && (
            <section className="panel p-5">
              <h2 className="font-sans text-sm font-semibold">Perkara</h2>
              <Link
                href={`/panel/perkara/${c.case.id}`}
                className="mt-2 block text-sm underline underline-offset-4"
              >
                {c.case.code} · {c.case.title}
              </Link>
            </section>
          )}
        </aside>
      </div>
    </div>
  );
}
