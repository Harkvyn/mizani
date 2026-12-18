import Link from "next/link";
import { caseWhere } from "@/lib/case-access";
import { prisma } from "@/lib/db";
import { requireStaff } from "@/lib/session";
import {
  CASE_STATUS_LABEL,
  CASE_TYPE_LABEL,
  ENTITY_LABEL,
  INVOICE_STATUS_LABEL,
} from "@/lib/config";
import { formatShortDate } from "@/lib/time";
import { PageHeader } from "@/components/PageHeader";
import { Chip } from "@/components/Chips";
import { Empty } from "@/components/Empty";

export const metadata = { title: "Cases" };

export default async function PerkaraList({ searchParams }) {
  const user = await requireStaff();
  const sp = await searchParams;
  const status = ["AKTIF", "SELESAI", "DITUTUP"].includes(sp.status)
    ? sp.status
    : sp.status === "semua"
      ? null
      : "AKTIF";
  const entity = ["PAHAM", "MIZANI", "AMP"].includes(sp.entitas) ? sp.entitas : null;
  const mine = user.role === "ADVOKAT" && sp.milik === "saya";

  const cases = await prisma.case.findMany({
    where: {
      ...caseWhere(user),
      ...(status ? { status } : {}),
      ...(entity ? { entity } : {}),
      ...(mine
        ? { OR: [{ leadLawyerId: user.id }, { members: { some: { userId: user.id } } }] }
        : {}),
    },
    include: { client: true, leadLawyer: true, area: true, invoices: true },
    orderBy: { createdAt: "desc" },
  });

  const qs = (p) =>
    `/panel/perkara?${new URLSearchParams({
      status: status || "semua",
      ...(entity ? { entitas: entity } : {}),
      ...(mine ? { milik: "saya" } : {}),
      ...p,
    })}`;

  return (
    <div className="max-w-6xl">
      <PageHeader
        title="Cases"
        description="Konsultasi yang berlanjut menjadi penanganan perkara."
        actions={
          ["ADMIN", "ADVOKAT"].includes(user.role) && (
            <Link href="/panel/perkara/baru" className="btn-primary btn-sm">
              New case
            </Link>
          )
        }
      />

      <div className="mb-4 flex flex-wrap gap-x-6 gap-y-2 text-sm">
        <nav className="flex flex-wrap gap-1" aria-label="Status">
          {[
            ["AKTIF", "Active"],
            ["SELESAI", "Completed"],
            ["DITUTUP", "Closed"],
            ["semua", "All"],
          ].map(([k, l]) => (
            <Link
              key={k}
              href={qs({ status: k })}
              aria-current={(status || "semua") === k ? "page" : undefined}
              className={`rounded-md px-3 py-1.5 ${(status || "semua") === k ? "bg-accent text-on-ink" : "text-muted hover:bg-surface hover:text-ink"}`}
            >
              {l}
            </Link>
          ))}
        </nav>
        <nav className="flex flex-wrap gap-1" aria-label="Entitas">
          {[[null, "All entities"], ...Object.entries(ENTITY_LABEL)].map(([k, l]) => (
            <Link
              key={k || "all"}
              href={k ? qs({ entitas: k }) : `/panel/perkara?status=${status || "semua"}`}
              className={`rounded-md px-3 py-1.5 ${entity === k ? "bg-accent-soft font-medium text-accent" : "text-muted hover:bg-surface hover:text-ink"}`}
            >
              {l}
            </Link>
          ))}
        </nav>
        {user.role === "ADVOKAT" && (
          <Link
            href={qs({ milik: mine ? "" : "saya" })}
            className="self-center text-ink underline underline-offset-4"
          >
            {mine ? "Show all" : "My cases only"}
          </Link>
        )}
      </div>

      <div className="panel overflow-x-auto">
        {cases.length === 0 ? (
          <Empty title="Belum ada perkara di filter ini">
            Perkara dibuat dari konsultasi yang sudah selesai, lewat tombol “Jadikan perkara”.
          </Empty>
        ) : (
          <>
            <ul className="divide-y divide-line md:hidden">
              {cases.map((c) => {
                const inv = c.invoices.find((i) => i.status !== "BATAL");
                return (
                  <li key={c.id}>
                    <Link
                      href={`/panel/perkara/${c.id}`}
                      className="block px-4 py-3 hover:bg-paper"
                    >
                      <span className="block font-medium">{c.title}</span>
                      <span className="mt-0.5 block text-sm text-muted">
                        {c.client.name || c.client.email} · {c.leadLawyer.name}
                      </span>
                      <span className="mt-0.5 block text-xs text-muted">
                        {c.code} · {ENTITY_LABEL[c.entity]}
                      </span>
                      <span className="mt-2 flex flex-wrap gap-1.5">
                        {c.type === "PRO_BONO" ? (
                          <Chip>{CASE_TYPE_LABEL.PRO_BONO}</Chip>
                        ) : inv ? (
                          <Chip
                            tone={
                              inv.status === "LUNAS"
                                ? "ok"
                                : inv.status === "SEBAGIAN"
                                  ? "warn"
                                  : "neutral"
                            }
                          >
                            {INVOICE_STATUS_LABEL[inv.status]}
                          </Chip>
                        ) : (
                          <Chip>Belum ada proposal disetujui</Chip>
                        )}
                        {c.status !== "AKTIF" && <Chip>{CASE_STATUS_LABEL[c.status]}</Chip>}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
            <table className="data-table hidden min-w-[760px] md:table">
              <thead>
                <tr>
                  <th>Perkara</th>
                  <th>Client</th>
                  <th>Advokat</th>
                  <th>Entitas</th>
                  <th>Tagihan</th>
                </tr>
              </thead>
              <tbody>
                {cases.map((c) => {
                  const inv = c.invoices.find((i) => i.status !== "BATAL");
                  return (
                    <tr key={c.id} className="hover:bg-paper">
                      <td>
                        <Link
                          href={`/panel/perkara/${c.id}`}
                          className="font-medium hover:underline"
                        >
                          {c.title}
                        </Link>
                        <div className="num text-xs text-muted">
                          {c.code} · {c.area.name} · {formatShortDate(c.createdAt)}
                        </div>
                      </td>
                      <td>{c.client.name || c.client.email}</td>
                      <td>{c.leadLawyer.name}</td>
                      <td className="whitespace-nowrap">{ENTITY_LABEL[c.entity]}</td>
                      <td>
                        <div className="flex flex-wrap gap-1.5">
                          {c.type === "PRO_BONO" ? (
                            <Chip>{CASE_TYPE_LABEL.PRO_BONO}</Chip>
                          ) : inv ? (
                            <Chip
                              tone={
                                inv.status === "LUNAS"
                                  ? "ok"
                                  : inv.status === "SEBAGIAN"
                                    ? "warn"
                                    : "neutral"
                              }
                            >
                              {INVOICE_STATUS_LABEL[inv.status]}
                            </Chip>
                          ) : (
                            <Chip>Belum ada proposal disetujui</Chip>
                          )}
                          {c.status !== "AKTIF" && <Chip>{CASE_STATUS_LABEL[c.status]}</Chip>}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </>
        )}
      </div>
    </div>
  );
}
