# MIZANI — Sistem Manajemen Kantor Hukum

Next.js 15 (JavaScript) + PostgreSQL (Prisma). Spesifikasi lengkap: `../spesifikasi.md`.

## Menjalankan di lokal

Gunakan Node 22.23.4 (patch keamanan 21 Oktober 2026). Jika memakai nvm,
jalankan `nvm install && nvm use` dari folder `web/`; versi ada di `.nvmrc`.

```bash
cp .env.example .env    # isi AUTH_SECRET dan konfigurasi lokal
npm ci                 # instal sesuai package-lock.json
npm run db:dev          # PostgreSQL lokal tanpa Docker (Prisma Dev); salin URL-nya ke DATABASE_URL
npx prisma migrate dev  # buat tabel
npm run seed            # 8 bidang, akun demo, hari libur tanggal tetap
npm run dev             # http://localhost:3000
```

Catatan untuk Prisma Dev: tambahkan `&connection_limit=1&pgbouncer=true` di akhir `DATABASE_URL`.
Untuk PostgreSQL biasa (VPS/Docker), cukup URL standar.

Dengan `AUTH_DEV_LOGIN=true`, halaman `/masuk` menampilkan tombol login cepat untuk akun demo
(`admin@`, `agung@`, `sari@`, `bima@`, `staff@`, `keuangan@mizani.test`). Fitur ini otomatis mati di produksi.

Membuat pengajuan contoh (hanya pengembangan):

```bash
node -e 'fetch("http://localhost:3000/api/dev/simulasi",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({areaId:4,urgency:"MENDESAK"})}).then(r=>r.json()).then(console.log)'
```

## Konfigurasi (.env)

| Variabel | Fungsi |
|---|---|
| `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET` | Login Google + Google Meet. Redirect URI: `{AUTH_URL}/api/auth/callback/google` dan `{AUTH_URL}/api/google/callback`. Aktifkan Google Calendar API. |
| `ADMIN_EMAILS` | Email yang otomatis menjadi Admin saat pertama login. |
| `TELEGRAM_BOT_TOKEN`, `TELEGRAM_BOT_USERNAME` | Bot dari @BotFather. Lokal: `npm run telegram:poll`. Produksi: tombol "Pasang webhook" di Pengaturan. |
| `UPLOAD_DIR` | Folder penyimpanan dokumen & bukti transfer. |
| `CRON_SECRET` | Opsional, untuk memicu pengingat H-1 dari cron luar (`POST /api/cron/reminders`). |

Tanpa token Telegram, isi notifikasi dicetak ke log server dan dicatat di tabel `NotificationLog`.

## Alur awal setelah deploy

1. Login dengan email yang ada di `ADMIN_EMAILS`.
2. Petugas login dengan Google → Admin membuka **Pengguna**, mengubah role, dan mencentang bidang keahlian advokat.
3. **Pengaturan**: hubungkan akun Google kantor, isi hari libur keagamaan & cuti bersama, atur advokat piket.
4. Setiap petugas membuka **Profil** → *Buka bot Telegram* untuk mengaktifkan notifikasi.

## Struktur

Peta lengkap modul dan alur data: [`docs/architecture.md`](docs/architecture.md).
Konvensi perubahan kode: [`CONTRIBUTING.md`](CONTRIBUTING.md).

- `src/lib/schedule.js` — aturan kalender murni (jam kerja, slot, urgensi, geser otomatis). Diuji di `tests/`.
- `src/lib/scheduler.js` — penjadwalan dengan database, notifikasi, Google Calendar, pengingat H-1.
- `src/lib/ocr.js`, `src/lib/ocr-parse.js` — OCR bukti transfer (Tesseract, gratis).
- `src/lib/reports.js` — laporan profit per bulan / perkara / advokat.
- `src/app/actions/case/` — action dokumen, timeline, proposal, termin, dan pembayaran.
- `src/components/case/billing/` — komponen tampilan tagihan dan proposal.
- `src/lib/billing-summary.js` — perhitungan tagihan murni, tanpa akses database.
- `src/lib/validation/` — schema input perkara dan pengajuan konsultasi.
- `src/app/(public)` — halaman depan & form pengajuan. `src/app/akun` — portal client. `src/app/panel` — panel petugas.

## Dokumentasi

- [`docs/deploy-instacloud.md`](docs/deploy-instacloud.md) — deploy InstaCloud dengan volume persisten, compute always-on, dan migrasi terpisah.
- [`docs/deploy-vps.md`](docs/deploy-vps.md) — panduan lengkap memasang di VPS, langkah demi langkah.
- [`docs/setup-integrasi.md`](docs/setup-integrasi.md) — membuat kredensial Google Cloud dan bot Telegram.
- `docs/screenshots/` — tangkapan layar aplikasi (data contoh).

## Deploy ke VPS (Docker)

Ringkasan; panduan lengkap ada di `docs/deploy-vps.md`.

Butuh VPS dengan Docker, domain yang mengarah ke IP VPS, dan reverse proxy HTTPS.

```bash
cp .env.example .env     # isi AUTH_SECRET, AUTH_URL=https://domain-anda, Google, Telegram, POSTGRES_PASSWORD
docker compose up -d --build
```

Container aplikasi otomatis menjalankan migrasi database dan seed data awal (8 bidang + hari libur;
akun demo tidak dibuat di produksi). Aplikasi hanya mendengarkan di `127.0.0.1:3000`, jadi pasang
reverse proxy HTTPS di depannya. Contoh paling sederhana dengan Caddy (`/etc/caddy/Caddyfile`):

```
domain-anda.com {
    reverse_proxy 127.0.0.1:3000
}
```

Setelah online:
1. Daftarkan `https://domain-anda/api/auth/callback/google` dan `https://domain-anda/api/google/callback`
   sebagai Authorized redirect URI di Google Cloud Console.
2. Login dengan email di `ADMIN_EMAILS`, lalu **Settings → Pasang webhook** untuk bot Telegram.

Data penting tersimpan di volume Docker `pgdata` (database) dan `storage` (dokumen & bukti transfer).
Backup keduanya secara berkala, misalnya `docker compose exec db pg_dump -U mizani mizani > backup.sql`.

## Pemeriksaan kode

```bash
npm run check          # format + ESLint tanpa warning + unit test
npm run build          # build produksi
npm run format         # format otomatis bila diperlukan
```

Unit test memakai `node:test` dan tidak memerlukan database. CI menjalankan
pemeriksaan serta build; uji integrasi layanan eksternal tetap dilakukan dengan
environment yang sudah dikonfigurasi.

## Integritas, akses, dan pemulihan

Perbaikan transaksi, audit Admin, pembatasan dokumen berdasarkan tim, dan pengingat dijelaskan di [catatan perbaikan](docs/perbaikan-integritas-2026-10-27.md). Ikuti [backup dan uji restore](docs/backup-restore.md) untuk mencadangkan database beserta berkas dan memverifikasi hasil pemulihan.
