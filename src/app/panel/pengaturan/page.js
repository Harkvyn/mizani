import { prisma } from "@/lib/db";
import { requireStaff } from "@/lib/session";
import { getConnectedEmail, googleConfigured } from "@/lib/google";
import { telegramEnabled } from "@/lib/telegram";
import { addDays, dateKey, keyToDbDate, dbDateToKey, weekStart, formatDate } from "@/lib/time";
import { PageHeader } from "@/components/PageHeader";
import { ActionForm, SubmitButton } from "@/components/ActionForm";
import { Chip } from "@/components/Chips";
import {
  addHolidayAction,
  deleteHolidayAction,
  setDutyAction,
  disconnectGoogleAction,
  setTelegramWebhookAction,
  saveBankInfoAction,
} from "@/app/actions/admin";

export const metadata = { title: "Settings" };

export default async function PengaturanPage({ searchParams }) {
  await requireStaff(["ADMIN"]);
  const sp = await searchParams;
  const today = dateKey(new Date());
  const [googleEmail, holidays, lawyers, rosters, bank] = await Promise.all([
    getConnectedEmail(),
    prisma.holiday.findMany({
      where: { date: { gte: keyToDbDate(addDays(today, -1)) } },
      orderBy: { date: "asc" },
    }),
    prisma.user.findMany({ where: { role: "ADVOKAT", active: true }, orderBy: { name: "asc" } }),
    prisma.dutyRoster.findMany({
      where: { weekStart: { gte: keyToDbDate(weekStart(today)) } },
      include: { user: true },
      orderBy: { weekStart: "asc" },
      take: 8,
    }),
    prisma.setting.findUnique({ where: { key: "rekening_pembayaran" } }),
  ]);
  const weeks = Array.from({ length: 6 }, (_, i) => addDays(weekStart(today), i * 7));
  const rosterMap = Object.fromEntries(rosters.map((r) => [dbDateToKey(r.weekStart), r.user]));

  return (
    <div className="max-w-4xl space-y-10">
      <PageHeader title="Settings" />

      <section>
        <h2 className="text-lg font-semibold">Google Calendar & Meet</h2>
        <p className="mt-1 text-sm text-muted">
          Akun Google kantor dipakai untuk membuat event kalender dan link Google Meet otomatis.
        </p>
        {sp.google === "terhubung" && (
          <p className="mt-2 text-sm text-ok">Akun Google berhasil dihubungkan.</p>
        )}
        {sp.google === "gagal" && (
          <p className="mt-2 text-sm text-urgent">Gagal menghubungkan akun Google.</p>
        )}
        <div className="panel mt-3 flex flex-wrap items-center justify-between gap-3 p-5">
          {!googleConfigured() ? (
            <p className="text-sm text-muted">
              Isi AUTH_GOOGLE_ID dan AUTH_GOOGLE_SECRET di .env terlebih dahulu.
            </p>
          ) : googleEmail ? (
            <>
              <p className="text-sm">
                Terhubung sebagai <span className="font-medium">{googleEmail}</span>
              </p>
              <form action={disconnectGoogleAction}>
                <button className="btn-ghost btn-sm">Putuskan</button>
              </form>
            </>
          ) : (
            <>
              <p className="text-sm text-muted">
                Belum terhubung. Link Meet tidak akan dibuat otomatis.
              </p>
              <a href="/api/google/connect" className="btn-primary btn-sm">
                Hubungkan akun Google
              </a>
            </>
          )}
        </div>
      </section>

      <section>
        <h2 className="text-lg font-semibold">Rekening pembayaran</h2>
        <p className="mt-1 text-sm text-muted">
          Tercetak di bagian bawah setiap tagihan dan Proposal Jasa Hukum.
        </p>
        <ActionForm action={saveBankInfoAction} className="panel mt-3 space-y-3 p-5">
          <label htmlFor="bankInfo" className="sr-only">
            Rekening pembayaran
          </label>
          <textarea
            id="bankInfo"
            name="bankInfo"
            rows={3}
            className="input"
            defaultValue={bank?.value || ""}
            placeholder={"Contoh:\nBank BCA 1234567890 a.n. Klinik Hukum MIZANI"}
          />
          <SubmitButton className="btn-ghost btn-sm">Simpan</SubmitButton>
        </ActionForm>
      </section>

      <section>
        <h2 className="text-lg font-semibold">Bot Telegram</h2>
        <div className="panel mt-3 space-y-3 p-5 text-sm">
          <p>
            Status:{" "}
            <Chip tone={telegramEnabled() ? "ok" : "warn"}>
              {telegramEnabled() ? "Token terpasang" : "Token belum diisi"}
            </Chip>
          </p>
          <p className="text-muted">
            Produksi: pasang webhook sekali. Pengembangan lokal: jalankan{" "}
            <code>npm run telegram:poll</code>.
          </p>
          <ActionForm action={setTelegramWebhookAction}>
            <SubmitButton className="btn-ghost btn-sm" pendingText="Memasang…">
              Pasang webhook
            </SubmitButton>
          </ActionForm>
        </div>
      </section>

      <section>
        <h2 className="text-lg font-semibold">Advokat piket darurat</h2>
        <p className="mt-1 text-sm text-muted">
          Pengajuan pidana mendesak di luar jam kerja langsung ditugaskan ke advokat piket minggu
          itu.
        </p>
        <div className="panel mt-3 overflow-x-auto">
          <table className="data-table">
            <thead>
              <tr>
                <th>Minggu mulai</th>
                <th>Advokat piket</th>
              </tr>
            </thead>
            <tbody>
              {weeks.map((w) => (
                <tr key={w}>
                  <td className="whitespace-nowrap">
                    {formatDate(new Date(`${w}T05:00:00Z`), { weekday: undefined })}
                  </td>
                  <td>
                    <ActionForm
                      action={setDutyAction}
                      className="flex flex-wrap items-center gap-2"
                    >
                      <input type="hidden" name="week" value={w} />
                      <select
                        name="userId"
                        defaultValue={rosterMap[w]?.id || ""}
                        className="input w-56 py-1.5"
                        aria-label={`Piket minggu ${w}`}
                      >
                        <option value="">Tidak ada piket</option>
                        {lawyers.map((l) => (
                          <option key={l.id} value={l.id}>
                            {l.name}
                          </option>
                        ))}
                      </select>
                      <SubmitButton className="btn-ghost btn-sm">Simpan</SubmitButton>
                    </ActionForm>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section>
        <h2 className="text-lg font-semibold">Hari libur & cuti bersama</h2>
        <p className="mt-1 text-sm text-muted">
          Tanggal di sini tidak dipakai untuk jadwal otomatis. Libur keagamaan dan cuti bersama
          perlu diisi tiap tahun sesuai SKB pemerintah.
        </p>
        <ActionForm
          action={addHolidayAction}
          resetOnSuccess
          className="mt-3 flex flex-wrap items-end gap-2"
        >
          <div>
            <label htmlFor="hdate" className="label">
              Tanggal
            </label>
            <input id="hdate" name="date" type="date" className="input" />
          </div>
          <div className="min-w-56 flex-1">
            <label htmlFor="hname" className="label">
              Keterangan
            </label>
            <input id="hname" name="name" className="input" placeholder="Contoh: Idul Fitri" />
          </div>
          <SubmitButton>Tambah</SubmitButton>
        </ActionForm>
        <ul className="panel mt-4 divide-y divide-line">
          {holidays.length === 0 && (
            <li className="px-5 py-3 text-sm text-muted">Belum ada hari libur ke depan.</li>
          )}
          {holidays.map((h) => (
            <li
              key={h.date.toISOString()}
              className="flex items-center justify-between gap-3 px-5 py-2.5 text-sm"
            >
              <span>
                <span className="num">
                  {formatDate(new Date(`${dbDateToKey(h.date)}T05:00:00Z`))}
                </span>
                <span className="text-muted"> · {h.name}</span>
              </span>
              <form action={deleteHolidayAction}>
                <input type="hidden" name="date" value={dbDateToKey(h.date)} />
                <button className="text-xs text-muted hover:text-urgent">Hapus</button>
              </form>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
