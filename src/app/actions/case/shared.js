import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { canAccessCaseTeam } from "@/lib/case-access";
import { requireStaff } from "@/lib/session";

export const APP_URL = () => process.env.AUTH_URL || "http://localhost:3000";

export function refreshCase(id) {
  revalidatePath(`/panel/perkara/${id}`);
  revalidatePath(`/akun/perkara/${id}`);
  revalidatePath("/panel/perkara");
  revalidatePath("/panel/keuangan");
  revalidatePath("/panel");
}

export async function caseForStaff(caseId, roles) {
  const user = await requireStaff(roles);
  const c = await prisma.case.findUnique({ where: { id: caseId }, include: { members: true } });
  if (!canAccessCaseTeam(user, c)) throw new Error("Perkara tidak ditemukan");
  return { user, c };
}
