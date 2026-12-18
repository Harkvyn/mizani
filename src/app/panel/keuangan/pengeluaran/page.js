import Link from "next/link";
import { prisma } from "@/lib/db";
import { ENTITY_LABEL, EXPENSE_KIND_LABEL } from "@/lib/config";
import { formatRupiah, sumBig } from "@/lib/money";
import { formatShortDate, dateKey, keyToDbDate, addDays } from "@/lib/time";
import { parseRange } from "@/lib/reports";
import { ActionForm, SubmitButton } from "@/components/ActionForm";
import { requireStaff } from "@/lib/session";
import { Empty } from "@/components/Empty";
import { RangeFilter } from "../RangeFilter";
import { ExpenseForm } from "./ExpenseForm";
import { deleteExpenseAction } from "@/app/actions/finance";

export const metadata = { title: "Expenses" };

export default async function PengeluaranPage({ searchParams }) {
  await requireStaff(["ADMIN", "KEUANGAN"]);
  const sp = await searchParams;
  const range = parseRange(sp);
  const kind = Object.keys(EXPENSE_KIND_LABEL).includes(sp.jenis) ? sp.jenis : null;

  const [expenses, cases, lawyers] = await Promise.all([
    prisma.expense.findMany({
      where: {
        archivedAt: null,
        date: { gte: keyToDbDate(range.from), lt: keyToDbDate(addDays(range.to, 1)) },
        ...(range.entity ? { entity: range.entity } : {}),
        ...(kind ? { kind } : {}),
      },
      include: { case: true, lawyer: true, createdBy: true },
      orderBy: [{ date: "desc" }, { createdAt: "desc" }],
    }),
    prisma.case.findMany({
      where: { status: "AKTIF" },
      orderBy: { createdAt: "desc" },
      select: { id: true, code: true, title: true, entity: true },
    }),
    prisma.user.findMany({
      where: { role: "ADVOKAT" },
      orderBy: { name: "asc" },
      select: { id: true, name: true },
    }),
  ]);

  const totals = Object.keys(EXPENSE_KIND_LABEL).map((k) => [
    k,
    sumBig(expenses.filter((e) => e.kind === k).map((e) => e.amount)),
  ]);

  return (
    <div className="space-y-6">
      <ExpenseForm cases={cases} lawyers={lawyers} today={dateKey(new Date())} />

      <RangeFilter
        action="/panel/keuangan/pengeluaran"
        range={range}
        extra={kind ? { jenis: kind } : {}}
      />

      <dl className="panel grid divide-y divide-line sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        {totals.map(([k, v]) => (
          <div key={k} className="px-5 py-3">
            <dt className="text-xs text-muted">
              <Link
                href={`/panel/keuangan/pengeluaran?${new URLSearchParams({ dari: range.from, sampai: range.to, ...(range.entity ? { entitas: range.entity } : {}), ...(kind === k ? {} : { jenis: k }) })}`}
                className="hover:text-ink hover:underline"
              >
                {EXPENSE_KIND_LABEL[k]} {kind === k && "(filter aktif)"}
              </Link>
            </dt>
            <dd className="num mt-0.5 font-semibold">{formatRupiah(v)}</dd>
          </div>
        ))}
      </dl>

      <div className="panel overflow-x-auto">
        {expenses.length === 0 ? (
          <Empty title="Belum ada pengeluaran di rentang ini" />
        ) : (
          <table className="data-table min-w-[760px]">
            <thead>
              <tr>
                <th>Tanggal</th>
                <th>Keterangan</th>
                <th>Jenis</th>
                <th>Entitas</th>
                <th className="text-right">Nominal</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {expenses.map((e) => (
                <tr key={e.id}>
                  <td className="num whitespace-nowrap">{formatShortDate(e.date)}</td>
                  <td>
                    {e.note}
                    <div className="text-xs text-muted">
                      {[e.case && `${e.case.code}`, e.lawyer?.name, `dicatat ${e.createdBy.name}`]
                        .filter(Boolean)
                        .join(" · ")}
                    </div>
                  </td>
                  <td>{EXPENSE_KIND_LABEL[e.kind]}</td>
                  <td className="whitespace-nowrap">{ENTITY_LABEL[e.entity]}</td>
                  <td className="num text-right">{formatRupiah(e.amount)}</td>
                  <td>
                    <ActionForm action={deleteExpenseAction}>
                      <input type="hidden" name="expenseId" value={e.id} />
                      <input
                        name="reason"
                        className="input text-xs"
                        placeholder="Alasan pengarsipan"
                        aria-label="Alasan pengarsipan"
                        required
                        minLength={5}
                        maxLength={1000}
                      />
                      <SubmitButton className="text-xs text-muted hover:text-urgent">
                        Arsipkan
                      </SubmitButton>
                    </ActionForm>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
