"use server";

import { prisma } from "@/lib/db";
import { requireStaff, requireUser, isStaff } from "@/lib/session";
import { storeFile, validateFile } from "@/lib/files";
import { hit } from "@/lib/rate-limit";
import { runTransferOcr } from "@/lib/ocr";
import { parseRupiah } from "@/lib/money";
import { decidePayment, ConflictError } from "@/lib/integrity";
import { documentAllowed } from "@/lib/case-access";
import { audit, lockResource } from "@/lib/audit";
import { notifyUser, messages } from "@/lib/notify";
import { keyToDbDate } from "@/lib/time";
import { refreshCase } from "./shared";

export async function submitPaymentAction(fd) {
  const user = await requireUser();
  const installmentId = String(fd.get("installmentId"));
  const inst = await prisma.installment.findUnique({
    where: { id: installmentId },
    include: { invoice: { include: { case: { include: { members: true } } } } },
  });
  const staff = isStaff(user);
  if (!inst || (!staff && inst.invoice.case.clientId !== user.id))
    return { error: "Tagihan tidak ditemukan" };
  if (staff && !documentAllowed(user, { payment: true }, inst.invoice.case))
    return { error: "Tagihan tidak ditemukan" };
  if (inst.invoice.status === "BATAL") return { error: "Tagihan sudah dibatalkan" };
  if (!hit(`upload:${user.id}`, 30, 10 * 60_000))
    return { error: "Terlalu banyak unggahan, coba lagi beberapa menit lagi." };

  const file = fd.get("file");
  const err = validateFile(file, { imagesOnly: true });
  if (err) return { error: err };
  const ocr = await runTransferOcr(Buffer.from(await file.arrayBuffer()));

  const typed = parseRupiah(fd.get("amount"));
  const amount = typed ?? (ocr.amount ? BigInt(ocr.amount) : null);
  if (!amount) {
    return {
      error: "Nominal tidak terbaca dari gambar. Silakan isi nominal transfer secara manual.",
    };
  }
  const { storedName } = await storeFile(file);
  const paidKey = /^\d{4}-\d{2}-\d{2}$/.test(String(fd.get("paidAt") || ""))
    ? String(fd.get("paidAt"))
    : ocr.date || new Date().toISOString().slice(0, 10);

  const payment = await prisma.$transaction(async (tx) => {
    await lockResource(tx, `invoice:${inst.invoiceId}`);
    const current = await tx.installment.findUnique({
      where: { id: installmentId },
      include: { invoice: true },
    });
    if (!current || current.invoice.status === "BATAL") return null;
    const doc = await tx.document.create({
      data: {
        caseId: inst.invoice.caseId,
        uploadedById: user.id,
        category: "Bukti transfer",
        filename: file.name.slice(0, 200),
        storedName,
        mimeType: file.type,
        size: file.size,
        sharedWithClient: true,
      },
    });
    const payment = await tx.payment.create({
      data: {
        installmentId,
        amount,
        paidAt: keyToDbDate(paidKey),
        bank: String(fd.get("bank") || "").trim() || ocr.bank,
        proofDocumentId: doc.id,
        ocrText: ocr.text,
        ocrAmount: ocr.amount ? BigInt(ocr.amount) : null,
        ocrDate: ocr.date ? keyToDbDate(ocr.date) : null,
        ocrBank: ocr.bank,
        submittedById: user.id,
      },
    });

    await audit(
      tx,
      user,
      "Payment",
      payment.id,
      "SUBMIT",
      null,
      payment,
      "Unggah bukti transfer",
      inst.invoice.caseId,
    );
    return payment;
  });
  if (!payment) return { error: "Termin tidak tersedia" };

  const finance = await prisma.user.findMany({
    where: { role: { in: ["KEUANGAN", "ADMIN"] }, active: true },
  });
  for (const f of finance) {
    await notifyUser(
      f.id,
      "bukti_transfer",
      messages.paymentSubmitted(payment, inst.invoice.case.code),
    );
  }
  refreshCase(inst.invoice.caseId);
  const hint = ocr.amount ? ` OCR membaca Rp${Number(ocr.amount).toLocaleString("id-ID")}.` : "";
  return { ok: `Bukti transfer terkirim dan menunggu verifikasi.${hint}` };
}

export async function verifyPaymentAction(fd) {
  const user = await requireStaff(["ADMIN", "KEUANGAN"]);
  const id = String(fd.get("paymentId"));
  const decision = String(fd.get("decision"));
  if (!["setuju", "tolak"].includes(decision)) return { error: "Keputusan tidak valid" };
  const reason = String(fd.get("reason") || "").trim();
  const amount = parseRupiah(fd.get("amount"));
  if (decision === "tolak" && !reason) return { error: "Tulis alasan penolakan" };
  if (decision === "setuju" && (!amount || amount <= 0n)) return { error: "Nominal tidak valid" };
  const paid = String(fd.get("paidAt") || "");
  const data =
    decision === "tolak"
      ? { status: "DITOLAK", rejectReason: reason }
      : {
          status: "TERVERIFIKASI",
          amount,
          ...(/^\d{4}-\d{2}-\d{2}$/.test(paid) ? { paidAt: keyToDbDate(paid) } : {}),
        };
  let result;
  try {
    result = await decidePayment(prisma, user, id, data, reason || "Verifikasi bukti transfer");
  } catch (err) {
    if (err instanceof ConflictError) return { error: err.message };
    throw err;
  }
  const { p, inv } = result;
  await notifyUser(
    p.installment.invoice.case.clientId,
    decision === "tolak" ? "pembayaran_ditolak" : "pembayaran_terverifikasi",
    decision === "tolak"
      ? `<b>Bukti transfer belum dapat diverifikasi · ${p.installment.invoice.case.code}</b>\nAlasan: ${reason}`
      : `<b>Pembayaran diterima · ${p.installment.invoice.case.code}</b>\nRp${Number(amount).toLocaleString("id-ID")} untuk ${p.installment.label}.${inv.status === "LUNAS" ? "\nTagihan sudah lunas. Terima kasih." : ""}`,
  );
  refreshCase(p.installment.invoice.caseId);
  return {
    ok:
      decision === "tolak"
        ? "Pembayaran ditolak."
        : "Pembayaran terverifikasi. Sisa tagihan sudah dihitung ulang.",
  };
}
