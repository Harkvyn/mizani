import { test } from "node:test";
import assert from "node:assert/strict";
import { parseTransferText, parseAmount } from "../src/lib/ocr-parse.js";

test("struk BCA mobile", () => {
  const text = `m-BCA
Transfer Berhasil
13/10/2026 14:22:05
Ke Rekening 1234567890
AGUNG MUJI RESTIYONO
Nominal Rp 2.500.000,00
Biaya Admin Rp 0,00
No. Ref 9812736451`;
  assert.deepEqual(parseTransferText(text), { amount: 2500000, date: "2026-10-13", bank: "BCA" });
});

test("struk BRImo dengan nama bulan", () => {
  const text = `BRImo
Transaksi Berhasil
05 Okt 2026, 09:12 WIB
Jumlah Transfer
Rp7.500.000
Biaya Admin Rp2.500
Total Rp7.502.500`;
  const r = parseTransferText(text);
  assert.equal(r.bank, "BRI");
  assert.equal(r.date, "2026-10-05");
  assert.ok([7500000, 7502500].includes(r.amount));
});

test("Livin Mandiri, format IDR", () => {
  const r = parseTransferText(
    `Livin' by Mandiri\nTransfer successful\nAmount IDR 15,000,000.00\n12 October 2026`,
  );
  assert.deepEqual(r, { amount: 15000000, date: "2026-10-12", bank: "Mandiri" });
});

test("nomor rekening panjang tidak dianggap nominal", () => {
  assert.equal(parseAmount("Rekening 0987654321123\nsebesar 750.000"), 750000);
});

test("tanpa angka → null", () => {
  assert.deepEqual(parseTransferText("foto buram"), { amount: null, date: null, bank: null });
});
