import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { CHANNEL_LABEL, DOC_STATUS_LABEL, OFFICE } from "@/lib/config";
import { formatRange, formatShortDate } from "@/lib/time";
import { clientRescheduleState, clientSlotOptions } from "@/lib/scheduler";
import { groupSlots } from "@/lib/slots";
import { ConsultStatusChip, UrgencyChip } from "@/components/Chips";
import { SlotPicker } from "@/components/SlotPicker";
import { clientRescheduleAction } from "@/app/actions/client";

export default async function ClientConsultPage({ params }) {
  const { id } = await params;
  const user = await requireUser(`/akun/konsultasi/${id}`);
  const c = await prisma.consultation.findFirst({
    where: { id, clientId: user.id },
    include: { area: true, appointment: { include: { lawyer: true } }, case: true },
  });
  if (!c) notFound();

  const appt = c.appointment?.status === "AKTIF" ? c.appointment : null;
  const state = clientRescheduleState(appt);
  const groups =
    state.allowed && c.status === "TERJADWAL" ? groupSlots(await clientSlotOptions(c)) : [];

  const rows = [
    ["Bidang", c.area.name],
    ["Diajukan", formatShortDate(c.createdAt)],
    ["Dokumen", DOC_STATUS_LABEL[c.docStatus]],
    ["Metode", CHANNEL_LABEL[c.channel]],
    ["Advokat", c.appointment?.lawyer?.name || "Sedang ditentukan"],
    [
      "Jadwal",
      appt
        ? formatRange(appt.startAt, appt.endAt)
        : c.channel === "WHATSAPP"
          ? "Dihubungi via WhatsApp"
          : "-",
    ],
  ];
  if (appt && c.channel === "MEET") rows.push(["Link Meet", appt.meetLink || "Dikirim menyusul"]);
  if (appt && c.channel === "TATAP_MUKA") rows.push(["Lokasi", OFFICE.address]);

  return (
    <div>
      <Link href="/akun" className="text-sm text-muted hover:text-ink">
        ← Kembali
      </Link>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <h1 className="text-3xl font-semibold">{c.code}</h1>
        {c.urgency === "MENDESAK" && <UrgencyChip urgency={c.urgency} />}
        <ConsultStatusChip status={c.status} />
      </div>

      <dl className="panel mt-6 divide-y divide-line">
        {rows.map(([k, v]) => (
          <div key={k} className="grid gap-1 px-5 py-3 sm:grid-cols-[9rem_1fr]">
            <dt className="text-sm text-muted">{k}</dt>
            <dd className="text-sm break-words">
              {k === "Link Meet" && v.startsWith("http") ? (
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
          <dt className="text-sm text-muted">Ringkasan</dt>
          <dd className="mt-1 text-sm whitespace-pre-line">{c.summary}</dd>
        </div>
      </dl>

      {c.case && (
        <p className="mt-4 text-sm">
          Konsultasi ini berlanjut menjadi perkara{" "}
          <Link href={`/akun/perkara/${c.case.id}`} className="underline underline-offset-4">
            {c.case.code}
          </Link>
          .
        </p>
      )}

      {c.status === "TERJADWAL" && appt && (
        <section className="mt-10">
          <h2 className="text-xl font-semibold">Ajukan jadwal ulang</h2>
          <p className="mt-1 text-sm text-muted">
            Bisa satu kali, paling lambat 24 jam sebelum jadwal. Slot di bawah adalah jadwal kosong
            advokat yang sama.
          </p>
          <div className="mt-4">
            {state.allowed ? (
              <SlotPicker action={clientRescheduleAction} consultationId={c.id} groups={groups} />
            ) : (
              <p className="rounded-md border border-line bg-surface px-4 py-3 text-sm text-muted">
                {state.reason}{" "}
                <a href={OFFICE.whatsappUrl} className="text-ink underline underline-offset-4">
                  {OFFICE.whatsapp}
                </a>
              </p>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
