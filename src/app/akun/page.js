import Link from "next/link";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { CHANNEL_LABEL, CASE_STATUS_LABEL, INVOICE_STATUS_LABEL } from "@/lib/config";
import { formatRange } from "@/lib/time";
import { ConsultStatusChip, UrgencyChip, Chip } from "@/components/Chips";
import { Empty } from "@/components/Empty";
import { TelegramConnect } from "@/components/TelegramConnect";

export const metadata = { title: "Akun saya" };

export default async function AkunPage() {
  const user = await requireUser("/akun");
  const [consultations, cases] = await Promise.all([
    prisma.consultation.findMany({
      where: { clientId: user.id },
      include: { area: true, appointment: true },
      orderBy: { createdAt: "desc" },
    }),
    prisma.case.findMany({
      where: { clientId: user.id },
      include: { area: true, invoices: true },
      orderBy: { createdAt: "desc" },
    }),
  ]);

  return (
    <div className="space-y-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold">Halo, {user.name?.split(" ")[0] || "Anda"}</h1>
          <p className="mt-1 text-sm text-muted">
            Pantau pengajuan, jadwal, dan perkara Anda di sini.
          </p>
        </div>
        <Link href="/konsultasi" className="btn-primary">
          Ajukan konsultasi baru
        </Link>
      </div>

      <TelegramConnect user={user} />

      {cases.length > 0 && (
        <section>
          <h2 className="text-xl font-semibold">Perkara</h2>
          <ul className="panel mt-4 divide-y divide-line">
            {cases.map((c) => {
              const inv = c.invoices.find((i) => i.status !== "BATAL");
              return (
                <li key={c.id}>
                  <Link
                    href={`/akun/perkara/${c.id}`}
                    className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 hover:bg-paper"
                  >
                    <span>
                      <span className="block font-medium">{c.title}</span>
                      <span className="text-sm text-muted">
                        {c.code} · {c.area.name}
                      </span>
                    </span>
                    <span className="flex gap-2">
                      <Chip tone={c.status === "AKTIF" ? "accent" : "neutral"}>
                        {CASE_STATUS_LABEL[c.status]}
                      </Chip>
                      {inv && (
                        <Chip tone={inv.status === "LUNAS" ? "ok" : "warn"}>
                          {INVOICE_STATUS_LABEL[inv.status]}
                        </Chip>
                      )}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <section>
        <h2 className="text-xl font-semibold">Pengajuan konsultasi</h2>
        <div className="panel mt-4">
          {consultations.length === 0 ? (
            <Empty title="Belum ada pengajuan">
              Ajukan konsultasi pertama Anda. Jadwal langsung dibuat setelah pengajuan terkirim.
            </Empty>
          ) : (
            <ul className="divide-y divide-line">
              {consultations.map((c) => (
                <li key={c.id}>
                  <Link
                    href={`/akun/konsultasi/${c.id}`}
                    className="grid gap-2 px-5 py-4 hover:bg-paper sm:grid-cols-[1fr_auto]"
                  >
                    <span>
                      <span className="block font-medium">{c.area.name}</span>
                      <span className="text-sm text-muted">
                        {c.code} · {CHANNEL_LABEL[c.channel]}
                      </span>
                      <span className="mt-1 block text-sm">
                        {c.appointment && c.appointment.status === "AKTIF"
                          ? formatRange(c.appointment.startAt, c.appointment.endAt)
                          : c.channel === "WHATSAPP" && c.status === "BARU"
                            ? "Menunggu dihubungi via WhatsApp"
                            : ""}
                      </span>
                    </span>
                    <span className="flex gap-2 sm:justify-end">
                      {c.urgency === "MENDESAK" && <UrgencyChip urgency={c.urgency} />}
                      <ConsultStatusChip status={c.status} />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}
