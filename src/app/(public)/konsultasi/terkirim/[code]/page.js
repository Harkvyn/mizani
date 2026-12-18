import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { CHANNEL_LABEL, OFFICE } from "@/lib/config";
import { formatRange } from "@/lib/time";
import { TelegramConnect } from "@/components/TelegramConnect";

export const metadata = { title: "Pengajuan terkirim" };

export default async function TerkirimPage({ params }) {
  const { code } = await params;
  const user = await requireUser(`/konsultasi/terkirim/${code}`);
  const c = await prisma.consultation.findFirst({
    where: { code, clientId: user.id },
    include: { area: true, appointment: true },
  });
  if (!c) notFound();

  return (
    <div className="mx-auto max-w-2xl px-4 py-12 sm:px-6 sm:py-16">
      <p className="num text-sm text-muted">{c.code}</p>
      <h1 className="mt-1 text-3xl font-semibold sm:text-4xl">Pengajuan Anda sudah masuk.</h1>
      <p className="mt-3 text-muted">
        Terima kasih. Advokat yang menangani {c.area.name.toLowerCase()} sudah menerima pengajuan
        Anda.
      </p>

      <dl className="panel mt-8 divide-y divide-line">
        <div className="grid gap-1 px-5 py-4 sm:grid-cols-[10rem_1fr]">
          <dt className="text-sm text-muted">Metode</dt>
          <dd className="text-sm">{CHANNEL_LABEL[c.channel]}</dd>
        </div>
        <div className="grid gap-1 px-5 py-4 sm:grid-cols-[10rem_1fr]">
          <dt className="text-sm text-muted">Jadwal</dt>
          <dd className="text-sm">
            {c.appointment
              ? formatRange(c.appointment.startAt, c.appointment.endAt)
              : c.channel === "WHATSAPP"
                ? `Tim MIZANI akan menghubungi ${c.contactPhone} melalui WhatsApp.`
                : "Jadwal sedang diatur petugas. Anda akan dikabari segera."}
          </dd>
        </div>
        {c.channel === "TATAP_MUKA" && (
          <div className="grid gap-1 px-5 py-4 sm:grid-cols-[10rem_1fr]">
            <dt className="text-sm text-muted">Lokasi</dt>
            <dd className="text-sm">
              {OFFICE.address}{" "}
              <a
                href={OFFICE.mapsUrl}
                target="_blank"
                rel="noreferrer"
                className="underline underline-offset-4"
              >
                Peta
              </a>
            </dd>
          </div>
        )}
        {c.channel === "MEET" && (
          <div className="grid gap-1 px-5 py-4 sm:grid-cols-[10rem_1fr]">
            <dt className="text-sm text-muted">Link Meet</dt>
            <dd className="text-sm break-all">
              {c.appointment?.meetLink ? (
                <a href={c.appointment.meetLink} className="underline underline-offset-4">
                  {c.appointment.meetLink}
                </a>
              ) : (
                "Dikirim menyusul ke akun dan email Anda."
              )}
            </dd>
          </div>
        )}
      </dl>

      <div className="mt-6">
        <TelegramConnect user={user} />
      </div>

      <div className="mt-8 flex flex-wrap gap-3">
        <Link href="/akun" className="btn-primary">
          Lihat di akun saya
        </Link>
        <a href={OFFICE.whatsappUrl} className="btn-ghost">
          Hubungi WhatsApp Official
        </a>
      </div>
    </div>
  );
}
