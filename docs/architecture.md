# Arsitektur aplikasi

MIZANI menggunakan Next.js App Router dengan JavaScript. PostgreSQL diakses lewat
Prisma. Halaman mengambil data melalui Server Components; form mutasi memakai
Server Actions. API Routes menangani callback, webhook, file, dan ekspor.

## Peta direktori

| Lokasi | Tanggung jawab |
|---|---|
| `src/app/(public)/` | Beranda, pengajuan konsultasi, dan kebijakan privasi |
| `src/app/akun/` | Portal client: konsultasi, perkara, proposal, dan pembayaran |
| `src/app/panel/` | Dashboard petugas, jadwal, perkara, keuangan, dan pengaturan |
| `src/app/cetak/` | Dokumen proposal dan tagihan untuk dicetak |
| `src/app/api/` | Auth, integrasi Google/Telegram, unduhan file, health, laporan |
| `src/app/actions/` | Otorisasi, validasi form, mutasi data, dan revalidasi halaman |
| `src/components/` | Komponen tampilan dan form bersama |
| `src/components/case/billing/` | Tampilan tagihan, termin, bukti pembayaran, dan proposal |
| `src/lib/` | Aturan bisnis, akses database, helper, dan klien integrasi |
| `src/lib/validation/` | Schema Zod untuk input perkara dan konsultasi |
| `prisma/schema.prisma` | Model database, relasi, dan enum |
| `prisma/migrations/` | Riwayat perubahan schema database |
| `prisma/seed.mjs` | Data awal; akun demo hanya untuk pengembangan |
| `scripts/` | Operasi lokal, konfigurasi produksi, OCR, dan entrypoint Docker |
| `tests/` | Unit test tanpa database atau jaringan |

## Modul perkara dan tagihan

`app/actions/case.js` berisi pembuatan dan pembaruan perkara. Action terkait
dipisahkan dalam `app/actions/case/`:

| Modul | Operasi |
|---|---|
| `documents.js` | Unggah dokumen dan pengaturan akses client |
| `timeline.js` | Tambah, ubah, dan hapus aktivitas perkara |
| `proposals.js` | Draf, pengiriman, persetujuan, penolakan, dan revisi proposal |
| `installments.js` | Tambah, ubah, dan hapus termin tagihan |
| `payments.js` | Bukti transfer, OCR, verifikasi, dan penolakan pembayaran |
| `shared.js` | Pemeriksaan perkara untuk petugas dan revalidasi halaman terkait |

`components/case/Billing.js` menyusun tampilan tagihan dan proposal. Detailnya
berada di `billing/InvoiceSection.js`, `InstallmentCard.js`, `PaymentHistory.js`,
`PaymentUploadForm.js`, dan `ProposalSection.js`.

`lib/billing-summary.js` menghitung total, pembayaran terverifikasi, dan sisa
tagihan tanpa mengimpor database. `lib/billing.js` menyimpan operasi Prisma untuk
pembuatan tagihan dan pembaruan status. Pemisahan ini memungkinkan komponen serta
test memakai perhitungan yang sama tanpa memuat integrasi server.

## Alur utama

1. Client masuk dan mengirim pengajuan. `actions/intake.js` memvalidasi data
   dengan `lib/validation/intake.js`.
2. `lib/schedule.js` menghitung slot berdasarkan jam kerja, hari libur, urgensi,
   dan beban advokat. Modul ini murni dan diuji tanpa database.
3. `lib/scheduler.js` memuat data, mengunci penjadwalan dengan PostgreSQL advisory
   lock dalam transaksi, menyimpan hasil, lalu menyinkronkan kalender dan notifikasi.
4. Petugas dapat mengubah konsultasi menjadi perkara, mengelola tim, dokumen,
   serta timeline melalui action perkara.
5. Persetujuan proposal menyimpan status dan membuat tagihan dalam transaksi.
   Pembayaran baru mengurangi sisa tagihan setelah diverifikasi.

## Aturan yang perlu dijaga

- Role (`ADMIN`, `ADVOKAT`, `STAFF`, `KEUANGAN`, `CLIENT`) dibaca dari database
  setiap request lewat `lib/session.js`. Portal client memeriksa kepemilikan data.
- Nominal database memakai `BigInt`. `lib/money.js` menangani format dan parsing;
  ringkasan tagihan hanya menghitung pembayaran berstatus `TERVERIFIKASI`.
- Penjadwalan memakai WIB. Gunakan `lib/time.js` untuk membedakan tanggal kalender
  dan timestamp, serta `lib/codes.js` untuk kode referensi.
- File berada di `UPLOAD_DIR`; metadata dan hak akses berada di database.
  Akses file melalui route `/api/files/[id]`.
- Google Calendar dan Telegram dipanggil melalui modul integrasi. Sebagian efek
  terjadi setelah transaksi; kegagalan integrasi tidak otomatis membatalkan data
  yang sudah tersimpan. Belum ada antrean retry persisten umum untuk semua efek.
- Cron internal memerlukan proses server yang terus hidup. Untuk penjadwal
  eksternal, lihat konfigurasi produksi dan panduan deploy.

## Verifikasi

`npm run check` memeriksa format, lint, serta unit test penjadwalan, parsing OCR,
konfigurasi produksi, perhitungan tagihan, dan schema validasi. `npm run build`
memeriksa kompilasi seluruh route dan batas Server/Client Components.

Suite ini belum mencakup end-to-end browser, transaksi database nyata, atau
integrasi OAuth/Calendar/Telegram. Lakukan uji penerimaan fitur dengan akun dan
environment tujuan sebelum digunakan di produksi.
