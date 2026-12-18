import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { caseWhere } from "@/lib/case-access";
import { prisma } from "@/lib/db";
import { requireStaff } from "@/lib/session";
import { CHANNEL_LABEL } from "@/lib/config";
import {
  addDays,
  dateKey,
  fromWib,
  formatTime,
  formatDate,
  formatShortDate,
  keyToDbDate,
} from "@/lib/time";
import { UrgencyChip, Chip } from "@/components/Chips";
import { Empty } from "@/components/Empty";
import { formatRupiah, sumBig } from "@/lib/money";
import { installmentPaid } from "@/lib/billing-summary";

export const metadata = { title: "Dashboard" };

function Card({ title, href, linkLabel, children, className = "" }) {
  return (
    <section className={`panel flex min-w-0 flex-col ${className}`}>
      <div className="flex items-center justify-between gap-3 px-5 pt-5 pb-3">
        <h2 className="text-base font-semibold">{title}</h2>
        {href && (
          <Link
            href={href}
            className="inline-flex items-center gap-1 text-xs font-medium text-muted hover:text-ink"
          >
            {linkLabel} <ArrowUpRight size={14} aria-hidden />
          </Link>
        )}
      </div>
      <div className="flex-1">{children}</div>
    </section>
  );
}

function Stat({ value, label, href, tone }) {
  const body = (
    <>
      <p
        className={`num truncate text-xl font-bold sm:text-2xl ${tone === "warn" ? "text-warn" : "text-ink"}`}
      >
        {value}
      </p>
      <p className="mt-4 text-sm text-muted sm:mt-6">{label}</p>
    </>
  );
  return href ? (
    <Link
      href={href}
      className="panel block min-w-0 p-4 transition-colors hover:border-line-strong sm:p-5"
    >
      {body}
    </Link>
  ) : (
    <div className="panel min-w-0 p-4 sm:p-5">{body}</div>
  );
}

export default async function PanelHome() {
  const user = await requireStaff();
  const today = dateKey(new Date());
  const isLawyer = user.role === "ADVOKAT";
  const scheduling = ["ADMIN", "ADVOKAT", "STAFF"].includes(user.role);
  const finance = ["ADMIN", "KEUANGAN"].includes(user.role);
  const mine = isLawyer ? { assignedToId: user.id } : {};
  const monthStart = `${today.slice(0, 7)}-01`;

  const [
    needsAction,
    todayAppts,
    waQueue,
    activeCases,
    pendingPayments,
    openInstallments,
    monthIncome,
  ] = await Promise.all([
    scheduling
      ? prisma.consultation.findMany({
          where: { OR: [{ flagged: true }, { assignedToId: null, status: "BARU" }], ...mine },
          include: { area: true },
          orderBy: { createdAt: "asc" },
        })
      : [],
    scheduling
      ? prisma.appointment.findMany({
          where: {
            status: "AKTIF",
            startAt: { gte: fromWib(today, 0), lt: fromWib(addDays(today, 1), 0) },
            ...(isLawyer ? { lawyerId: user.id } : {}),
          },
          include: { consultation: { include: { area: true } }, lawyer: true },
          orderBy: { startAt: "asc" },
        })
      : [],
    scheduling
      ? prisma.consultation.findMany({
          where: { channel: "WHATSAPP", status: "BARU", ...mine },
          include: { area: true, assignedTo: true },
          orderBy: [{ urgency: "desc" }, { createdAt: "asc" }],
        })
      : [],
    prisma.case.count({ where: { status: "AKTIF", ...caseWhere(user) } }),
    finance
      ? prisma.payment.findMany({
          where: { status: "MENUNGGU" },
          include: { installment: { include: { invoice: { include: { case: true } } } } },
          orderBy: { createdAt: "asc" },
        })
      : [],
    finance
      ? prisma.installment.findMany({
          where: { invoice: { status: { in: ["TERKIRIM", "SEBAGIAN"] } } },
          include: { invoice: { include: { case: true } }, payments: true },
          orderBy: { dueDate: "asc" },
        })
      : [],
    finance
      ? prisma.payment.findMany({
          where: {
            status: "TERVERIFIKASI",
            paidAt: { gte: keyToDbDate(monthStart), lt: keyToDbDate(addDays(today, 1)) },
          },
          select: { amount: true },
        })
      : [],
  ]);

  const unpaid = openInstallments.filter((i) => installmentPaid(i) < i.amount);
  const overdue = unpaid.filter((i) => i.dueDate && i.dueDate < keyToDbDate(today));
  const outstanding = sumBig(unpaid.map((i) => i.amount - installmentPaid(i)));

  const stats = [];
  if (scheduling) {
    stats.push({
      value: todayAppts.length,
      label: isLawyer ? "Sesi Anda hari ini" : "Sesi hari ini",
      href: "/panel/jadwal",
    });
    stats.push({
      value: needsAction.length,
      label: "Perlu tindakan",
      href: "/panel/konsultasi?f=tindakan",
      tone: needsAction.length ? "warn" : null,
    });
  }
  if (finance) {
    stats.push({
      value: formatRupiah(sumBig(monthIncome.map((p) => p.amount))),
      label: "Pemasukan bulan ini",
      href: "/panel/keuangan/laporan",
    });
    stats.push({
      value: formatRupiah(outstanding),
      label: "Sisa tagihan belum dibayar",
      href: "/panel/keuangan",
    });
  }
  if (scheduling && stats.length < 4)
    stats.push({ value: waQueue.length, label: "Antrean WhatsApp", href: "/panel/konsultasi" });
  if (stats.length < 4)
    stats.push({
      value: activeCases,
      label: isLawyer ? "Perkara aktif Anda" : "Perkara aktif",
      href: "/panel/perkara",
    });
  if (finance && stats.length < 4) {
    stats.push({
      value: pendingPayments.length,
      label: "Bukti transfer menunggu",
      href: "/panel/keuangan",
      tone: pendingPayments.length ? "warn" : null,
    });
  }

  return (
    <div className="max-w-6xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Selamat datang, {user.name?.split(" ")[0]}</h1>
        <p className="mt-1 text-sm text-muted">{formatDate(new Date())}</p>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {stats.slice(0, 4).map((s) => (
          <Stat key={s.label} {...s} />
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
        {scheduling && (
          <Card
            title={isLawyer ? "Jadwal Anda hari ini" : "Jadwal hari ini"}
            href="/panel/jadwal"
            linkLabel="Kalender"
          >
            {todayAppts.length === 0 ? (
              <Empty title="Tidak ada sesi hari ini" />
            ) : (
              <ul className="space-y-2 px-5 pb-5">
                {todayAppts.map((a) => (
                  <li key={a.id}>
                    <Link
                      href={`/panel/konsultasi/${a.consultationId}`}
                      className="flex items-center gap-4 rounded-xl bg-paper px-4 py-3 hover:bg-accent-soft"
                    >
                      <span className="num w-[5.5rem] shrink-0 text-sm font-semibold sm:w-24">
                        {formatTime(a.startAt)}–{formatTime(a.endAt)}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold">
                          {a.consultation.contactName}
                        </span>
                        <span className="block truncate text-xs text-muted">
                          {a.consultation.area.name} · {CHANNEL_LABEL[a.consultation.channel]}
                          {!isLawyer && ` · ${a.lawyer.name}`}
                        </span>
                      </span>
                      {a.consultation.urgency === "MENDESAK" && <UrgencyChip urgency="MENDESAK" />}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        )}

        {scheduling && (
          <Card title="Perlu tindakan" href="/panel/konsultasi?f=tindakan" linkLabel="Semua">
            {needsAction.length === 0 ? (
              <Empty title="Tidak ada yang tertunda">
                Semua pengajuan sudah punya advokat dan jadwal.
              </Empty>
            ) : (
              <ul className="divide-y divide-line px-5 pb-2">
                {needsAction.map((c) => (
                  <li key={c.id}>
                    <Link
                      href={`/panel/konsultasi/${c.id}`}
                      className="flex items-center justify-between gap-3 py-3"
                    >
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-semibold">
                          {c.contactName}
                        </span>
                        <span className="block truncate text-xs text-warn">
                          {c.flagReason || "Belum ada advokat"}
                        </span>
                      </span>
                      <UrgencyChip urgency={c.urgency} />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        )}

        {scheduling && waQueue.length > 0 && (
          <Card title="Antrean WhatsApp" className={finance ? "" : "lg:col-span-2"}>
            <ul className="divide-y divide-line px-5 pb-2">
              {waQueue.map((c) => (
                <li key={c.id}>
                  <Link
                    href={`/panel/konsultasi/${c.id}`}
                    className="flex items-center justify-between gap-3 py-3"
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-semibold">{c.contactName}</span>
                      <span className="block truncate text-xs text-muted">
                        {c.contactPhone} · {c.area.name}
                        {!isLawyer && c.assignedTo && ` · ${c.assignedTo.name}`}
                      </span>
                    </span>
                    <span className="flex shrink-0 items-center gap-2">
                      {c.urgency === "MENDESAK" && <UrgencyChip urgency="MENDESAK" />}
                      <span className="text-xs text-muted">{formatShortDate(c.createdAt)}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </Card>
        )}

        {finance && (
          <Card title="Pembayaran menunggu verifikasi" href="/panel/keuangan" linkLabel="Tagihan">
            {pendingPayments.length === 0 ? (
              <Empty title="Tidak ada bukti transfer baru" />
            ) : (
              <ul className="divide-y divide-line px-5 pb-2">
                {pendingPayments.map((p) => (
                  <li key={p.id}>
                    <Link
                      href={`/panel/perkara/${p.installment.invoice.caseId}?tab=tagihan`}
                      className="flex items-center justify-between gap-3 py-3"
                    >
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-semibold">
                          {p.installment.invoice.case.title}
                        </span>
                        <span className="text-xs text-muted">{p.installment.label}</span>
                      </span>
                      <span className="num text-sm font-semibold">{formatRupiah(p.amount)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        )}

        {finance && overdue.length > 0 && (
          <Card title="Lewat jatuh tempo">
            <ul className="divide-y divide-line px-5 pb-2">
              {overdue.map((i) => (
                <li key={i.id}>
                  <Link
                    href={`/panel/perkara/${i.invoice.caseId}?tab=tagihan`}
                    className="flex items-center justify-between gap-3 py-3"
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-semibold">
                        {i.invoice.case.title}
                      </span>
                      <span className="text-xs text-muted">{i.label}</span>
                    </span>
                    <span className="flex shrink-0 flex-col items-end gap-1">
                      <span className="num text-sm font-semibold">
                        {formatRupiah(i.amount - installmentPaid(i))}
                      </span>
                      <Chip tone="urgent">{formatShortDate(i.dueDate)}</Chip>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </Card>
        )}
      </div>
    </div>
  );
}
