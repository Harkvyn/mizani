import { prisma } from "@/lib/db";
import { requireStaff } from "@/lib/session";
import { PRACTICE_AREAS, ROLE_LABEL } from "@/lib/config";
import { formatShortDate } from "@/lib/time";
import { PageHeader } from "@/components/PageHeader";
import { Chip } from "@/components/Chips";
import { ActionForm, SubmitButton } from "@/components/ActionForm";
import { updateUserAction } from "@/app/actions/admin";

export const metadata = { title: "Users" };

const ORDER = ["ADMIN", "ADVOKAT", "STAFF", "KEUANGAN", "CLIENT"];

export default async function PenggunaPage({ searchParams }) {
  await requireStaff(["ADMIN"]);
  const sp = await searchParams;
  const showClients = sp.client === "1";
  const users = await prisma.user.findMany({
    where: showClients ? {} : { role: { not: "CLIENT" } },
    include: { areas: true },
    orderBy: [{ createdAt: "asc" }],
  });
  users.sort((a, b) => ORDER.indexOf(a.role) - ORDER.indexOf(b.role));

  return (
    <div className="max-w-5xl">
      <PageHeader
        title="Users"
        description="Petugas login dengan Google, lalu muncul di sini sebagai Client. Ubah role-nya untuk memberi akses panel. Advokat hanya menerima tugas otomatis untuk bidang yang dicentang."
      />
      <p className="mb-4 text-sm">
        <a
          href={showClients ? "/panel/pengguna" : "/panel/pengguna?client=1"}
          className="underline underline-offset-4"
        >
          {showClients
            ? "Sembunyikan client"
            : "Tampilkan juga akun client (untuk mengangkat petugas baru)"}
        </a>
      </p>

      <ul className="panel divide-y divide-line">
        {users.map((u) => (
          <li key={u.id}>
            <details className="group">
              <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-3 px-5 py-3 hover:bg-paper">
                <span>
                  <span className="font-medium">{u.name || u.email}</span>
                  <span className="block text-sm text-muted">{u.email}</span>
                </span>
                <span className="flex flex-wrap items-center gap-2">
                  {!u.active && <Chip tone="urgent">Nonaktif</Chip>}
                  {u.role === "ADVOKAT" && u.areas.length === 0 && (
                    <Chip tone="warn">Belum ada bidang</Chip>
                  )}
                  <Chip tone={u.telegramChatId ? "ok" : "neutral"}>
                    {u.telegramChatId ? "Telegram aktif" : "Telegram belum"}
                  </Chip>
                  <Chip tone="accent">{ROLE_LABEL[u.role]}</Chip>
                </span>
              </summary>
              <ActionForm
                action={updateUserAction}
                className="border-t border-line bg-paper px-5 py-4"
              >
                <input type="hidden" name="userId" value={u.id} />
                <div className="grid gap-4 sm:grid-cols-[12rem_1fr]">
                  <div className="space-y-3">
                    <div>
                      <label className="label" htmlFor={`role-${u.id}`}>
                        Role
                      </label>
                      <select
                        id={`role-${u.id}`}
                        name="role"
                        defaultValue={u.role}
                        className="input"
                      >
                        {ORDER.map((r) => (
                          <option key={r} value={r}>
                            {ROLE_LABEL[r]}
                          </option>
                        ))}
                      </select>
                    </div>
                    <label className="flex items-center gap-2 text-sm">
                      <input
                        type="checkbox"
                        name="active"
                        defaultChecked={u.active}
                        className="accent-[var(--accent)]"
                      />
                      Akun aktif
                    </label>
                    <p className="hint">Terdaftar {formatShortDate(u.createdAt)}</p>
                  </div>
                  <fieldset>
                    <legend className="label">Bidang keahlian (khusus advokat)</legend>
                    <div className="grid gap-1.5 sm:grid-cols-2">
                      {PRACTICE_AREAS.map((a) => (
                        <label key={a.id} className="flex items-center gap-2 text-sm">
                          <input
                            type="checkbox"
                            name="areas"
                            value={a.id}
                            defaultChecked={u.areas.some((x) => x.areaId === a.id)}
                            className="accent-[var(--accent)]"
                          />
                          {a.name}
                        </label>
                      ))}
                    </div>
                  </fieldset>
                </div>
                <div className="mt-4">
                  <input
                    name="reason"
                    className="input mt-2"
                    required
                    minLength={5}
                    maxLength={1000}
                    placeholder="Alasan perubahan"
                    aria-label="Alasan perubahan"
                  />
                  <SubmitButton className="btn-primary btn-sm">Simpan</SubmitButton>
                </div>
              </ActionForm>
            </details>
          </li>
        ))}
      </ul>
    </div>
  );
}
