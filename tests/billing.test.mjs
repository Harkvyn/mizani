import { test } from "node:test";
import assert from "node:assert/strict";
import { installmentPaid, invoiceSummary } from "../src/lib/billing-summary.js";

test("hanya pembayaran terverifikasi yang mengurangi sisa tagihan", () => {
  const installment = {
    amount: 1_000_000n,
    payments: [
      { status: "TERVERIFIKASI", amount: 300_000n },
      { status: "TERVERIFIKASI", amount: 200_000n },
      { status: "MENUNGGU", amount: 400_000n },
      { status: "DITOLAK", amount: 100_000n },
    ],
  };

  assert.equal(installmentPaid(installment), 500_000n);
  assert.deepEqual(invoiceSummary({ installments: [installment] }), {
    total: 1_000_000n,
    paid: 500_000n,
    remaining: 500_000n,
  });
});

test("tagihan menjumlahkan seluruh termin termasuk success fee yang belum ditetapkan", () => {
  const invoice = {
    installments: [
      { amount: 500_000n, payments: [{ status: "TERVERIFIKASI", amount: 500_000n }] },
      { amount: 500_000n, payments: [] },
      { amount: 0n, payments: [] },
    ],
  };

  assert.deepEqual(invoiceSummary(invoice), {
    total: 1_000_000n,
    paid: 500_000n,
    remaining: 500_000n,
  });
});

test("kelebihan bayar tidak membuat sisa tagihan negatif", () => {
  const invoice = {
    installments: [{ amount: 100n, payments: [{ status: "TERVERIFIKASI", amount: 150n }] }],
  };

  assert.deepEqual(invoiceSummary(invoice), { total: 100n, paid: 150n, remaining: 0n });
});

test("perhitungan tetap presisi untuk nominal melebihi batas integer Number", () => {
  const amount = 9_007_199_254_740_993n;
  const invoice = {
    installments: [{ amount, payments: [{ status: "TERVERIFIKASI", amount: amount - 1n }] }],
  };

  assert.equal(invoiceSummary(invoice).remaining, 1n);
});

test("tagihan tanpa termin memiliki ringkasan nol", () => {
  assert.deepEqual(invoiceSummary({ installments: [] }), { total: 0n, paid: 0n, remaining: 0n });
});
