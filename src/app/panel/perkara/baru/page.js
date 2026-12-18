import Link from "next/link";
import { prisma } from "@/lib/db";
import { requireStaff } from "@/lib/session";
import { ENTITY_LABEL, PRACTICE_AREAS } from "@/lib/config";
import { PageHeader } from "@/components/PageHeader";
import { ActionForm, SubmitButton } from "@/components/ActionForm";
import { createCaseAction } from "@/app/actions/case";

export const metadata = { title: "New case" };

export default async function NewCasePage({ searchParams }) {
  const user = await requireStaff(["ADMIN", "ADVOKAT"]);
  const sp = await searchParams;
  const consult = sp.konsultasi
    ? await prisma.consultation.findFirst({
        where: { id: sp.konsultasi, ...(user.role === "ADMIN" ? {} : { assignedToId: user.id }) },
        include: { client: true, area: true, case: true },
      })
    : null;
  const [lawyers, clients] = await Promise.all([
    prisma.user.findMany({ where: { role: "ADVOKAT", active: true }, orderBy: { name: "asc" } }),
    consult
      ? []
      : prisma.user.findMany({ where: { role: "CLIENT" }, orderBy: { name: "asc" }, take: 500 }),
  ]);

  if (consult?.case) {
    return (
      <p className="text-sm">
        Konsultasi ini sudah menjadi perkara{" "}
        <Link href={`/panel/perkara/${consult.case.id}`} className="underline">
          {consult.case.code}
        </Link>
        .
      </p>
    );
  }

  const defaultEntity = consult?.area.slug === "pro-bono" ? "PAHAM" : "MIZANI";
  const defaultType = consult?.area.slug === "pro-bono" ? "PRO_BONO" : "BERBAYAR";
  const defaultLead = consult?.assignedToId || (user.role === "ADVOKAT" ? user.id : "");

  return (
    <div className="max-w-2xl">
      <PageHeader
        title="New case"
        description={
          consult
            ? `Dari konsultasi ${consult.code} · ${consult.contactName}`
            : "Perkara tanpa konsultasi sebelumnya."
        }
      />
      <ActionForm action={createCaseAction} className="panel space-y-5 p-5 sm:p-6">
        {consult && (
          <>
            <input type="hidden" name="consultationId" value={consult.id} />
            <input type="hidden" name="clientId" value={consult.clientId} />
          </>
        )}
        {!consult && (
          <div>
            <label htmlFor="clientId" className="label">
              Client
            </label>
            <select id="clientId" name="clientId" className="input" defaultValue="">
              <option value="">Pilih client</option>
              {clients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name || c.email} · {c.email}
                </option>
              ))}
            </select>
            <p className="hint">Client harus sudah pernah masuk dengan Google.</p>
          </div>
        )}
        <div>
          <label htmlFor="title" className="label">
            Judul perkara
          </label>
          <input
            id="title"
            name="title"
            className="input"
            placeholder="Contoh: Gugatan wanprestasi kontrak distribusi"
          />
        </div>
        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label htmlFor="areaId" className="label">
              Bidang
            </label>
            <select id="areaId" name="areaId" className="input" defaultValue={consult?.areaId || 1}>
              {PRACTICE_AREAS.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="entity" className="label">
              Entitas
            </label>
            <select id="entity" name="entity" className="input" defaultValue={defaultEntity}>
              {Object.entries(ENTITY_LABEL).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </div>
        </div>
        <fieldset>
          <legend className="label">Jenis layanan</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {[
              ["BERBAYAR", "Berbayar", "Dengan Proposal Jasa Hukum dan tagihan"],
              ["PRO_BONO", "Pro Bono", "Tanpa biaya jasa"],
            ].map(([v, l, n]) => (
              <label
                key={v}
                className="flex cursor-pointer gap-3 rounded-md border border-line bg-surface px-4 py-3 has-[:checked]:border-accent has-[:checked]:bg-accent-soft"
              >
                <input
                  type="radio"
                  name="type"
                  value={v}
                  defaultChecked={v === defaultType}
                  className="mt-1 accent-[var(--accent)]"
                />
                <span>
                  <span className="block text-sm font-medium">{l}</span>
                  <span className="text-sm text-muted">{n}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
        {user.role === "ADMIN" ? (
          <>
            <div>
              <label htmlFor="leadLawyerId" className="label">
                Advokat utama
              </label>
              <select
                id="leadLawyerId"
                name="leadLawyerId"
                className="input"
                defaultValue={defaultLead}
              >
                <option value="">Pilih advokat</option>
                {lawyers.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name}
                  </option>
                ))}
              </select>
            </div>
            <fieldset>
              <legend className="label">Anggota tim (opsional)</legend>
              <div className="grid gap-1.5 sm:grid-cols-2">
                {lawyers.map((l) => (
                  <label key={l.id} className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      name="members"
                      value={l.id}
                      className="accent-[var(--accent)]"
                    />
                    {l.name}
                  </label>
                ))}
              </div>
            </fieldset>
          </>
        ) : (
          <input type="hidden" name="leadLawyerId" value={user.id} />
        )}
        <div>
          <label htmlFor="description" className="label">
            Catatan perkara (opsional)
          </label>
          <textarea
            id="description"
            name="description"
            rows={4}
            className="input"
            defaultValue={consult?.summary || ""}
          />
        </div>
        <SubmitButton pendingText="Membuat…">Buat perkara</SubmitButton>
      </ActionForm>
    </div>
  );
}
