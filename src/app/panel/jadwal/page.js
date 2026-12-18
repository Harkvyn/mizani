import Link from "next/link";
import { prisma } from "@/lib/db";
import { requireStaff } from "@/lib/session";
import { CHANNEL_LABEL } from "@/lib/config";
import {
  addDays,
  dateKey,
  weekStart,
  fromWib,
  wibParts,
  formatTime,
  keyToDbDate,
  dbDateToKey,
  minutesToLabel,
} from "@/lib/time";
import { WINDOWS } from "@/lib/schedule";
import { PageHeader } from "@/components/PageHeader";

export const metadata = { title: "Schedule" };

const DAY_START = 9 * 60;
const DAY_END = 17 * 60;
const ROW = 30;
const ROW_PX = 36;
const DAY_NAMES = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];

// Sesi yang waktunya bertumpuk (beda advokat) ditaruh berdampingan dalam lajur
function layoutLanes(appts) {
  const sorted = [...appts].sort((a, b) => a.startAt - b.startAt || b.endAt - a.endAt);
  const out = {};
  let group = [];
  let groupEnd = 0;
  const flush = () => {
    const lanes = [];
    for (const a of group) {
      let i = lanes.findIndex((end) => end <= a.startAt.getTime());
      if (i === -1) i = lanes.push(0) - 1;
      lanes[i] = a.endAt.getTime();
      out[a.id] = { lane: i };
    }
    for (const a of group) out[a.id].lanes = lanes.length;
    group = [];
  };
  for (const a of sorted) {
    if (group.length && a.startAt.getTime() >= groupEnd) flush();
    group.push(a);
    groupEnd = Math.max(groupEnd, a.endAt.getTime());
  }
  if (group.length) flush();
  return out;
}

function dayLabel(key) {
  const [y, m, d] = key.split("-").map(Number);
  const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return { name: DAY_NAMES[dow], date: `${d}/${m}` };
}

export default async function JadwalPage({ searchParams }) {
  const user = await requireStaff(["ADMIN", "ADVOKAT", "STAFF"]);
  const sp = await searchParams;
  const today = dateKey(new Date());
  const monday = /^\d{4}-\d{2}-\d{2}$/.test(sp.minggu || "")
    ? weekStart(sp.minggu)
    : weekStart(today);
  const lawyers = await prisma.user.findMany({
    where: { role: "ADVOKAT", active: true },
    orderBy: { name: "asc" },
  });
  const lawyerFilter = sp.advokat ?? (user.role === "ADVOKAT" ? user.id : "semua");

  const [appts, holidays] = await Promise.all([
    prisma.appointment.findMany({
      where: {
        status: "AKTIF",
        startAt: { gte: fromWib(monday, 0), lt: fromWib(addDays(monday, 7), 0) },
        ...(lawyerFilter !== "semua" ? { lawyerId: lawyerFilter } : {}),
      },
      include: { consultation: { include: { area: true } }, lawyer: true },
      orderBy: { startAt: "asc" },
    }),
    prisma.holiday.findMany({
      where: { date: { gte: keyToDbDate(monday), lt: keyToDbDate(addDays(monday, 7)) } },
    }),
  ]);
  const holidayMap = Object.fromEntries(holidays.map((h) => [dbDateToKey(h.date), h.name]));

  const allDays = Array.from({ length: 7 }, (_, i) => addDays(monday, i));
  const days = allDays.filter((k, i) => i < 5 || appts.some((a) => dateKey(a.startAt) === k));
  const byDay = Object.fromEntries(
    days.map((k) => [k, appts.filter((a) => dateKey(a.startAt) === k)]),
  );
  const rows = (DAY_END - DAY_START) / ROW;

  const q = (params) => {
    const s = new URLSearchParams({ minggu: monday, advokat: lawyerFilter, ...params });
    return `/panel/jadwal?${s}`;
  };
  const showLawyer = lawyerFilter === "semua";
  const outside = appts.filter((a) => {
    const m = wibParts(a.startAt).minutes;
    return m < DAY_START || m >= DAY_END;
  });

  return (
    <div>
      <PageHeader
        title="Schedule"
        description="Jam kerja Senin–Jumat 09.00–17.00 WIB, istirahat 11.00–13.00."
        actions={
          <>
            <Link href={q({ minggu: addDays(monday, -7) })} className="btn-ghost btn-sm">
              Previous week
            </Link>
            <Link href={q({ minggu: weekStart(today) })} className="btn-ghost btn-sm">
              This week
            </Link>
            <Link href={q({ minggu: addDays(monday, 7) })} className="btn-ghost btn-sm">
              Next week
            </Link>
          </>
        }
      />

      <form className="mb-5 flex flex-wrap items-center gap-2" action="/panel/jadwal">
        <input type="hidden" name="minggu" value={monday} />
        <label htmlFor="advokat" className="text-sm text-muted">
          Attorney
        </label>
        <select
          id="advokat"
          name="advokat"
          defaultValue={lawyerFilter}
          className="input w-auto py-1.5"
        >
          <option value="semua">All attorneys</option>
          {lawyers.map((l) => (
            <option key={l.id} value={l.id}>
              {l.name}
            </option>
          ))}
        </select>
        <button className="btn-ghost btn-sm">Show</button>
      </form>

      {/* Desktop: grid minggu */}
      <div className="panel hidden overflow-x-auto md:block">
        <div
          className="grid min-w-[720px]"
          style={{ gridTemplateColumns: `4rem repeat(${days.length}, minmax(0, 1fr))` }}
        >
          <div className="border-b border-line" />
          {days.map((k) => {
            const l = dayLabel(k);
            return (
              <div
                key={k}
                className={`border-b border-l border-line px-3 py-2 ${k === today ? "bg-accent-soft" : ""}`}
              >
                <p className={`text-sm font-medium ${k === today ? "text-accent" : ""}`}>
                  {l.name} <span className="num font-normal text-muted">{l.date}</span>
                </p>
                {holidayMap[k] && <p className="truncate text-xs text-urgent">{holidayMap[k]}</p>}
              </div>
            );
          })}

          <div className="relative">
            {Array.from({ length: rows }, (_, i) => (
              <div
                key={i}
                className="num pr-2 text-right text-[11px] text-muted"
                style={{ height: ROW_PX }}
              >
                {i % 2 === 0 ? minutesToLabel(DAY_START + i * ROW) : ""}
              </div>
            ))}
          </div>

          {days.map((k) => {
            const closed =
              Boolean(holidayMap[k]) || [0, 6].includes(new Date(`${k}T00:00:00Z`).getUTCDay());
            return (
              <div
                key={k}
                className="relative border-l border-line"
                style={{ height: rows * ROW_PX }}
              >
                {Array.from({ length: rows }, (_, i) => {
                  const m = DAY_START + i * ROW;
                  const inBreak = !WINDOWS.some(([s, e]) => m >= s && m < e);
                  return (
                    <div
                      key={i}
                      className={`border-b border-line/60 ${inBreak || closed ? "bg-[repeating-linear-gradient(135deg,transparent_0_6px,var(--line)_6px_7px)] opacity-60" : ""}`}
                      style={{ height: ROW_PX }}
                    />
                  );
                })}
                {(() => {
                  const lanes = layoutLanes(byDay[k]);
                  return byDay[k].map((a) => {
                    const m = wibParts(a.startAt).minutes;
                    const { lane, lanes: laneCount } = lanes[a.id];
                    if (m < DAY_START || m >= DAY_END) return null;
                    const top = ((m - DAY_START) / ROW) * ROW_PX;
                    const height = Math.max((a.durationMin / ROW) * ROW_PX - 3, ROW_PX - 3);
                    const urgent = a.consultation.urgency === "MENDESAK";
                    return (
                      <Link
                        key={a.id}
                        href={`/panel/konsultasi/${a.consultationId}`}
                        className={`absolute overflow-hidden rounded border px-2 py-1 text-xs hover:z-10 hover:shadow-sm ${
                          urgent
                            ? "border-urgent/50 bg-urgent-soft"
                            : "border-accent/30 bg-accent-soft"
                        }`}
                        style={{
                          top: top + 1,
                          height,
                          left: `calc(${(lane / laneCount) * 100}% + 3px)`,
                          width: `calc(${100 / laneCount}% - 6px)`,
                        }}
                        title={`${formatTime(a.startAt)} ${a.consultation.contactName} · ${a.consultation.area.name} · ${a.lawyer.name}`}
                      >
                        <span className="block truncate">
                          <span className="num font-medium">{formatTime(a.startAt)}</span>{" "}
                          <span className="font-medium">{a.consultation.contactName}</span>
                          {showLawyer && height <= 40 && (
                            <span className="text-muted"> · {a.lawyer.name.split(" ")[0]}</span>
                          )}
                        </span>
                        {height > 40 && (
                          <span className="block truncate text-muted">
                            {showLawyer ? a.lawyer.name : CHANNEL_LABEL[a.consultation.channel]}
                          </span>
                        )}
                      </Link>
                    );
                  });
                })()}
              </div>
            );
          })}
        </div>
      </div>

      {/* Mobile: agenda */}
      <div className="space-y-4 md:hidden">
        {days.map((k) => {
          const l = dayLabel(k);
          return (
            <section key={k} className="panel">
              <h2
                className={`border-b border-line px-4 py-2 font-sans text-sm font-medium ${k === today ? "text-accent" : ""}`}
              >
                {l.name} {l.date}
                {holidayMap[k] && <span className="ml-2 text-xs text-urgent">{holidayMap[k]}</span>}
              </h2>
              {byDay[k].length === 0 ? (
                <p className="px-4 py-3 text-sm text-muted">Kosong</p>
              ) : (
                <ul className="divide-y divide-line">
                  {byDay[k].map((a) => (
                    <li key={a.id}>
                      <Link
                        href={`/panel/konsultasi/${a.consultationId}`}
                        className="block px-4 py-3"
                      >
                        <span className="num text-sm font-medium">
                          {formatTime(a.startAt)}–{formatTime(a.endAt)}
                        </span>{" "}
                        <span className="text-sm">{a.consultation.contactName}</span>
                        <span className="block text-xs text-muted">
                          {a.consultation.area.name}
                          {showLawyer && ` · ${a.lawyer.name}`}
                          {a.consultation.urgency === "MENDESAK" && " · Mendesak"}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          );
        })}
      </div>

      {outside.length > 0 && (
        <section className="mt-6 hidden md:block">
          <h2 className="font-sans text-sm font-medium">Di luar jam kerja</h2>
          <ul className="mt-2 space-y-1 text-sm">
            {outside.map((a) => (
              <li key={a.id}>
                <Link href={`/panel/konsultasi/${a.consultationId}`} className="hover:underline">
                  {dayLabel(dateKey(a.startAt)).name} {formatTime(a.startAt)} ·{" "}
                  {a.consultation.contactName} · {a.lawyer.name}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
