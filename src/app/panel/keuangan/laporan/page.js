import Link from "next/link";
import { CASE_TYPE_LABEL } from "@/lib/config";
import { formatRupiah } from "@/lib/money";
import { parseRange, monthlyReport, caseReport, lawyerReport } from "@/lib/reports";
import { Empty } from "@/components/Empty";
import { RangeFilter } from "../RangeFilter";
import { ProfitChart } from "./ProfitChart";

export const metadata = { title: "Profit report" };

const TABS = [
  ["bulan", "Monthly"],
  ["perkara", "By case"],
  ["advokat", "By attorney"],
];
const MONTHS = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
];

function Money({ v, strong }) {
  return (
    <td
      className={`num text-right whitespace-nowrap ${strong ? "font-semibold" : ""} ${v < 0n ? "text-urgent" : ""}`}
    >
      {formatRupiah(v)}
    </td>
  );
}

export default async function LaporanPage({ searchParams }) {
  const sp = await searchParams;
  const tab = TABS.some(([k]) => k === sp.tab) ? sp.tab : "bulan";
  const range = parseRange(sp);
  const params = {
    dari: range.from,
    sampai: range.to,
    ...(range.entity ? { entitas: range.entity } : {}),
  };
  const csvHref = `/api/laporan?${new URLSearchParams({ jenis: tab, ...params })}`;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <nav className="flex gap-1" aria-label="Jenis laporan">
          {TABS.map(([k, l]) => (
            <Link
              key={k}
              href={`/panel/keuangan/laporan?${new URLSearchParams({ tab: k, ...params })}`}
              aria-current={tab === k ? "page" : undefined}
              className={`rounded-md px-3 py-1.5 text-sm ${tab === k ? "bg-accent text-on-ink" : "text-muted hover:bg-surface hover:text-ink"}`}
            >
              {l}
            </Link>
          ))}
        </nav>
        <a href={csvHref} className="btn-ghost btn-sm">
          Export CSV
        </a>
      </div>
      <RangeFilter action="/panel/keuangan/laporan" range={range} extra={{ tab }} />
      {tab === "perkara" && (
        <p className="text-sm text-muted">
          Per perkara menghitung seluruh umur perkara, tidak dibatasi rentang tanggal.
        </p>
      )}

      {tab === "bulan" && <MonthlyTab range={range} />}
      {tab === "perkara" && <CaseTab range={range} />}
      {tab === "advokat" && <LawyerTab range={range} />}
    </div>
  );
}

async function MonthlyTab({ range }) {
  const { rows, total } = await monthlyReport(range);
  const chartRows = rows.slice(-12).map((r) => ({
    key: r.key,
    profit: Number(r.profit),
    income: Number(r.income),
    expense: Number(r.operasional + r.biayaPerkara + r.feeAdvokat),
  }));
  return (
    <>
      <ProfitChart rows={chartRows} />
      <ul className="panel divide-y divide-line md:hidden">
        {[...rows, total].map((r) => (
          <li key={r.key} className={`px-4 py-3 ${r.key === "Total" ? "bg-paper" : ""}`}>
            <div className="flex items-baseline justify-between gap-3">
              <span className={r.key === "Total" ? "font-semibold" : ""}>
                {r.key === "Total"
                  ? "Total"
                  : `${MONTHS[Number(r.key.slice(5)) - 1]} ${r.key.slice(0, 4)}`}
              </span>
              <span className={`num font-semibold ${r.profit < 0n ? "text-urgent" : ""}`}>
                {formatRupiah(r.profit)}
              </span>
            </div>
            {r.key !== "Total" &&
            r.income === 0n &&
            r.operasional + r.biayaPerkara + r.feeAdvokat === 0n ? (
              <p className="mt-0.5 text-xs text-muted">Tidak ada transaksi</p>
            ) : (
              <dl className="mt-1 grid grid-cols-2 gap-x-4 text-xs text-muted">
                <dt>Pemasukan</dt>
                <dd className="num text-right">{formatRupiah(r.income)}</dd>
                <dt>Operasional</dt>
                <dd className="num text-right">{formatRupiah(r.operasional)}</dd>
                <dt>Biaya perkara</dt>
                <dd className="num text-right">{formatRupiah(r.biayaPerkara)}</dd>
                <dt>Fee advokat</dt>
                <dd className="num text-right">{formatRupiah(r.feeAdvokat)}</dd>
              </dl>
            )}
          </li>
        ))}
      </ul>
      <div className="panel hidden overflow-x-auto md:block">
        <table className="data-table min-w-[760px]">
          <thead>
            <tr>
              <th>Bulan</th>
              <th className="text-right">Pemasukan</th>
              <th className="text-right">Operasional</th>
              <th className="text-right">Biaya perkara</th>
              <th className="text-right">Fee advokat</th>
              <th className="text-right">Profit bersih</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.key}>
                <td>
                  {MONTHS[Number(r.key.slice(5)) - 1]} {r.key.slice(0, 4)}
                </td>
                <Money v={r.income} />
                <Money v={r.operasional} />
                <Money v={r.biayaPerkara} />
                <Money v={r.feeAdvokat} />
                <Money v={r.profit} strong />
              </tr>
            ))}
            <tr className="bg-paper">
              <td className="font-semibold">Total</td>
              <Money v={total.income} strong />
              <Money v={total.operasional} strong />
              <Money v={total.biayaPerkara} strong />
              <Money v={total.feeAdvokat} strong />
              <Money v={total.profit} strong />
            </tr>
          </tbody>
        </table>
      </div>
    </>
  );
}

async function CaseTab({ range }) {
  const rows = await caseReport(range);
  if (rows.length === 0)
    return (
      <div className="panel">
        <Empty title="Belum ada perkara berbayar atau berbiaya" />
      </div>
    );
  return (
    <>
      <ul className="panel divide-y divide-line md:hidden">
        {rows.map((r) => (
          <li key={r.id} className="px-4 py-3">
            <Link href={`/panel/perkara/${r.id}`} className="font-semibold hover:underline">
              {r.title}
            </Link>
            <p className="text-xs text-muted">
              {r.code} · {r.lawyer}
            </p>
            <dl className="mt-2 grid grid-cols-2 gap-x-4 text-xs text-muted">
              <dt>Nilai kontrak</dt>
              <dd className="num text-right">{formatRupiah(r.contract)}</dd>
              <dt>Dibayar</dt>
              <dd className="num text-right">{formatRupiah(r.paid)}</dd>
              <dt>Sisa</dt>
              <dd className="num text-right">{formatRupiah(r.remaining)}</dd>
              <dt>Biaya + fee</dt>
              <dd className="num text-right">{formatRupiah(r.biayaPerkara + r.feeAdvokat)}</dd>
              <dt className="font-semibold text-ink">Margin</dt>
              <dd
                className={`num text-right font-semibold ${r.margin < 0n ? "text-urgent" : "text-ink"}`}
              >
                {formatRupiah(r.margin)}
              </dd>
            </dl>
          </li>
        ))}
      </ul>
      <div className="panel hidden overflow-x-auto md:block">
        <table className="data-table min-w-[900px]">
          <thead>
            <tr>
              <th>Perkara</th>
              <th className="text-right">Nilai kontrak</th>
              <th className="text-right">Dibayar</th>
              <th className="text-right">Sisa</th>
              <th className="text-right">Biaya perkara</th>
              <th className="text-right">Fee advokat</th>
              <th className="text-right">Margin</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <td>
                  <Link href={`/panel/perkara/${r.id}`} className="font-medium hover:underline">
                    {r.title}
                  </Link>
                  <div className="text-xs text-muted">
                    {r.code} · {r.lawyer}
                    {r.type === "PRO_BONO" && ` · ${CASE_TYPE_LABEL.PRO_BONO}`}
                  </div>
                </td>
                <Money v={r.contract} />
                <Money v={r.paid} />
                <Money v={r.remaining} />
                <Money v={r.biayaPerkara} />
                <Money v={r.feeAdvokat} />
                <Money v={r.margin} strong />
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

async function LawyerTab({ range }) {
  const rows = await lawyerReport(range);
  if (rows.length === 0)
    return (
      <div className="panel">
        <Empty title="Belum ada advokat terdaftar" />
      </div>
    );
  return (
    <>
      <ul className="panel divide-y divide-line md:hidden">
        {rows.map((r) => (
          <li key={r.id} className="px-4 py-3">
            <p className="font-semibold">{r.name}</p>
            <dl className="mt-1 grid grid-cols-2 gap-x-4 text-xs text-muted">
              <dt>Konsultasi</dt>
              <dd className="num text-right">{r.consultations}</dd>
              <dt>Perkara baru</dt>
              <dd className="num text-right">{r.cases}</dd>
              <dt>Pendapatan dari perkara</dt>
              <dd className="num text-right">{formatRupiah(r.revenue)}</dd>
              <dt>Fee diterima</dt>
              <dd className="num text-right">{formatRupiah(r.fee)}</dd>
            </dl>
          </li>
        ))}
      </ul>
      <div className="panel hidden overflow-x-auto md:block">
        <table className="data-table min-w-[680px]">
          <thead>
            <tr>
              <th>Advokat</th>
              <th className="text-right">Konsultasi</th>
              <th className="text-right">Perkara baru</th>
              <th className="text-right">Pendapatan dari perkara</th>
              <th className="text-right">Fee diterima</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <td className="font-medium">{r.name}</td>
                <td className="num text-right">{r.consultations}</td>
                <td className="num text-right">{r.cases}</td>
                <Money v={r.revenue} />
                <Money v={r.fee} />
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
