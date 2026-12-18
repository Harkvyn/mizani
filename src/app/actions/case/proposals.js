"use server";

import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { parseRupiah, sumBig } from "@/lib/money";
import { transitionProposal, ConflictError } from "@/lib/integrity";
import { audit, changeReason, lockResource } from "@/lib/audit";
import { notifyUser } from "@/lib/notify";
import { keyToDbDate } from "@/lib/time";
import { INSTALLMENT_KINDS } from "@/lib/config";
import { APP_URL, refreshCase, caseForStaff } from "./shared";

export async function saveProposalAction(fd) {
  const caseId = String(fd.get("caseId"));
  const { user, c } = await caseForStaff(caseId, ["ADMIN", "ADVOKAT", "KEUANGAN"]);
  if (c.type !== "BERBAYAR") return { error: "Perkara Pro Bono tidak memakai proposal biaya" };
  const scope = String(fd.get("scope") || "").trim();
  if (scope.length < 10) return { error: "Uraikan ruang lingkup layanan (minimal 10 karakter)" };

  let items;
  try {
    items = JSON.parse(String(fd.get("items") || "[]"));
  } catch {
    return { error: "Rincian pembayaran tidak valid" };
  }
  if (!Array.isArray(items) || items.some((it) => !it || typeof it !== "object"))
    return { error: "Rincian pembayaran tidak valid" };
  const clean = [];
  for (const [i, it] of items.entries()) {
    if (!INSTALLMENT_KINDS.includes(it.kind)) return { error: "Jenis pembayaran tidak valid" };
    const amount = parseRupiah(it.amount) ?? 0n;
    if (amount <= 0n && it.kind !== "SUCCESS_FEE")
      return { error: `Nominal "${it.label || it.kind}" wajib diisi` };
    if (it.dueDate && !/^\d{4}-\d{2}-\d{2}$/.test(it.dueDate))
      return { error: "Tanggal jatuh tempo tidak valid" };
    clean.push({
      kind: it.kind,
      label: String(it.label || it.kind).slice(0, 120),
      amount,
      dueDate: it.dueDate ? keyToDbDate(it.dueDate) : null,
      sortOrder: i,
    });
  }
  if (clean.length === 0) return { error: "Tambahkan minimal satu rincian pembayaran" };
  const total = sumBig(clean.map((x) => x.amount));

  const result = await prisma.$transaction(async (tx) => {
    await lockResource(tx, `case:${caseId}`);
    if (
      await tx.proposal.findFirst({ where: { caseId, status: { in: ["TERKIRIM", "DISETUJUI"] } } })
    )
      return {
        error:
          "Proposal sudah terkirim/disetujui. Gunakan revisi untuk proposal yang masih menunggu.",
      };
    const draft = await tx.proposal.findFirst({
      where: { caseId, status: "DRAFT" },
      include: { items: true },
    });
    let after;
    if (draft) {
      await tx.proposalItem.deleteMany({ where: { proposalId: draft.id } });
      after = await tx.proposal.update({
        where: { id: draft.id },
        data: { scope, total, items: { create: clean } },
        include: { items: true },
      });
    } else {
      after = await tx.proposal.create({
        data: { caseId, scope, total, items: { create: clean } },
        include: { items: true },
      });
    }
    await audit(
      tx,
      user,
      "Proposal",
      after.id,
      "SAVE_DRAFT",
      draft,
      after,
      "Simpan draf proposal",
      caseId,
    );
  });
  if (result?.error) return result;
  refreshCase(caseId);
  return { ok: "Draf proposal tersimpan." };
}

async function proposalForStaff(id) {
  const p = await prisma.proposal.findUnique({ where: { id } });
  if (!p) throw new Error("Proposal tidak ditemukan");
  const { user } = await caseForStaff(p.caseId, ["ADMIN", "ADVOKAT", "KEUANGAN"]);
  return { user, p };
}

async function transition(user, id, from, to, reason) {
  try {
    return await transitionProposal(prisma, user, id, from, to, reason);
  } catch (err) {
    if (err instanceof ConflictError) return { error: err.message };
    throw err;
  }
}

export async function sendProposalAction(fd) {
  const id = String(fd.get("proposalId"));
  const { user } = await proposalForStaff(id);
  const p = await transition(user, id, "DRAFT", "TERKIRIM", "Kirim proposal untuk persetujuan");
  if (p.error) return p;
  await notifyUser(
    p.case.clientId,
    "proposal_terkirim",
    `<b>Proposal Jasa Hukum · ${p.case.code}</b>\nProposal untuk "${p.case.title}" menunggu persetujuan Anda.\n\n${APP_URL()}/akun/perkara/${p.caseId}`,
  );
  refreshCase(p.caseId);
  return { ok: "Proposal dikirim ke client." };
}

export async function staffAcceptProposalAction(fd) {
  const id = String(fd.get("proposalId"));
  const { user } = await proposalForStaff(id);
  const reason = changeReason(fd);
  if (!reason) return { error: "Isi sumber/alasan persetujuan di luar sistem (5–1000 karakter)" };
  const p = await transition(user, id, "TERKIRIM", "DISETUJUI", reason);
  if (p.error) return p;
  await notifyUser(
    p.case.leadLawyerId,
    "proposal_disetujui",
    `<b>Proposal disetujui · ${p.case.code}</b>\nTagihan sudah dibuat.`,
  );
  refreshCase(p.caseId);
  return { ok: "Proposal ditandai disetujui. Tagihan sudah dibuat." };
}

export async function clientRespondProposalAction(fd) {
  const user = await requireUser();
  const id = String(fd.get("proposalId"));
  const decision = String(fd.get("decision"));
  if (!["setuju", "tolak"].includes(decision)) return { error: "Keputusan tidak valid" };
  const ref = await prisma.proposal.findUnique({ where: { id }, include: { case: true } });
  if (!ref || ref.case.clientId !== user.id) return { error: "Proposal tidak ditemukan" };
  const accepted = decision === "setuju";
  const p = await transition(
    user,
    id,
    "TERKIRIM",
    accepted ? "DISETUJUI" : "DITOLAK",
    accepted ? "Persetujuan client melalui akun" : "Penolakan client melalui akun",
  );
  if (p.error) return p;
  await notifyUser(
    p.case.leadLawyerId,
    accepted ? "proposal_disetujui" : "proposal_ditolak",
    accepted
      ? `<b>Proposal disetujui · ${p.case.code}</b>\nTagihan sudah dibuat.`
      : `<b>Proposal ditolak client · ${p.case.code}</b>\n${p.case.title}`,
  );
  refreshCase(p.caseId);
  return {
    ok: accepted
      ? "Terima kasih, proposal disetujui."
      : "Proposal ditolak. Advokat akan menghubungi Anda.",
  };
}

export async function reviseProposalAction(fd) {
  const id = String(fd.get("proposalId"));
  const { user, p } = await proposalForStaff(id);
  const reason = changeReason(fd);
  if (!reason) return { error: "Isi alasan revisi (5–1000 karakter)" };
  if (p.status === "TERKIRIM") {
    const result = await transition(user, id, "TERKIRIM", "DRAFT", reason);
    if (result.error) return result;
  } else if (p.status === "DITOLAK") {
    await prisma.$transaction(async (tx) => {
      await lockResource(tx, `case:${p.caseId}`);
      const source = await tx.proposal.findUniqueOrThrow({
        where: { id },
        include: { items: true },
      });
      if (source.status !== "DITOLAK") throw new ConflictError("Proposal ini tidak bisa direvisi");
      const existing = await tx.proposal.findFirst({
        where: { caseId: p.caseId, status: "DRAFT" },
      });
      if (existing) return;
      const after = await tx.proposal.create({
        data: {
          caseId: p.caseId,
          scope: source.scope,
          total: source.total,
          items: {
            create: source.items.map(({ kind, label, amount, dueDate, sortOrder }) => ({
              kind,
              label,
              amount,
              dueDate,
              sortOrder,
            })),
          },
        },
      });
      await audit(tx, user, "Proposal", after.id, "REVISE", source, after, reason, p.caseId);
    });
  } else return { error: "Proposal ini tidak bisa direvisi" };
  refreshCase(p.caseId);
  return { ok: "Draf revisi proposal tersedia." };
}
