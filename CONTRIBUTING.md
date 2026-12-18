# Panduan developer

Baca [README](README.md) untuk setup dan [arsitektur](docs/architecture.md)
untuk mengetahui lokasi setiap fitur.

## Sebelum mengubah kode

1. Gunakan versi Node di `.nvmrc` dan `npm ci` agar dependensi sesuai lockfile.
2. Salin `.env.example` menjadi `.env`, isi konfigurasi lokal, lalu siapkan database
   mengikuti README. Jangan memakai database produksi untuk pengembangan.
3. Jalankan `npm run check` untuk mengetahui kondisi awal.

## Konvensi

- JavaScript dengan ESM. Alias `@/` menunjuk ke `src/`.
- Komponen React menggunakan PascalCase; helper menggunakan camelCase.
- Modul fitur dikelompokkan berdasarkan tanggung jawab. Contoh:
  `actions/case/proposals.js` dan `components/case/billing/ProposalSection.js`.
- Halaman menggunakan Server Components secara default. Tambahkan `"use client"`
  hanya pada komponen yang memerlukan state, event browser, atau browser API.
- Modul Server Actions memakai `"use server"` dan hanya mengekspor fungsi async.
  Helper bersama disimpan di modul biasa, seperti `actions/case/shared.js`.
- Otorisasi dan validasi input dilakukan di server sebelum akses atau perubahan data.
  Pembatasan tombol pada UI tidak menggantikan pemeriksaan di server.
- Gunakan `BigInt` untuk nominal rupiah dan helper di `lib/money.js`.
  Ubah `BigInt` menjadi string sebelum dikirim sebagai JSON.
- Gunakan helper `lib/time.js` untuk aturan WIB dan konversi tanggal database.
- Gunakan transaksi Prisma untuk perubahan data yang harus berhasil bersama.
  Panggilan integrasi eksternal perlu ditangani sebagai efek terpisah.
- Komentar menjelaskan alasan atau aturan bisnis; beri JSDoc ketika kontrak data
  atau batasan sebuah fungsi tidak langsung terlihat dari namanya.

## Pemeriksaan sebelum handover atau pull request

```bash
npm run format       # rapikan format otomatis
npm run check        # format, lint tanpa warning, unit test
npm run build        # kompilasi dan pemeriksaan integrasi modul Next.js
npm audit            # periksa advisory dependensi yang terpasang
```

Konfigurasi Prettier dan EditorConfig disertakan. Test memakai `node:test` dan
berada di `tests/*.test.mjs`. Tambahkan test pada aturan bisnis atau kasus regresi
yang berubah, terutama nominal, validasi, dan penjadwalan.

CI pada repository utama menjalankan pemeriksaan kode dan build untuk perubahan
di `web/`. Unit test tidak memerlukan database atau kredensial integrasi.
Build memerlukan akses jaringan untuk font Google yang dipakai `next/font`.

Setelah mengubah alur pengguna, periksa juga secara manual dengan role yang relevan.
Tes OAuth, Google Calendar, Telegram, unggah dokumen, OCR sebenarnya, dan transaksi
database memerlukan environment integrasi; unit test tidak mencakup seluruh alur itu.

Sertakan perubahan `package-lock.json` ketika dependensi berubah. Untuk perubahan
database, buat dan tinjau migrasi di `prisma/migrations/`, lalu sertakan instruksi
release. Hindari mencampurkan perubahan fitur dengan format ulang seluruh repository.
