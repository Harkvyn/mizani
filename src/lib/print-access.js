import { notFound } from "next/navigation";
import { caseWhere } from "@/lib/case-access";
import { prisma } from "@/lib/db";
import { requireUser, isStaff } from "@/lib/session";

// Dokumen cetak bisa dibuka petugas, atau client pemilik perkara
export async function loadCaseForPrint(caseId, callbackUrl) {
  const user = await requireUser(callbackUrl);
  const c = await prisma.case.findFirst({
    where: { id: caseId, ...(isStaff(user) ? caseWhere(user) : { clientId: user.id }) },
    include: { client: true, leadLawyer: true, area: true },
  });
  if (!c || (!isStaff(user) && c.clientId !== user.id)) notFound();
  const bank = await prisma.setting.findUnique({ where: { key: "rekening_pembayaran" } });
  return { user, c, bankInfo: bank?.value || null, staff: isStaff(user) };
}
