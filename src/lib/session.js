import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/db";
import { STAFF_ROLES } from "@/lib/config";

// Role dibaca dari database tiap request supaya perubahan dari Admin langsung berlaku
export async function getUser() {
  const session = await auth();
  if (!session?.user?.id) return null;
  const user = await prisma.user.findUnique({ where: { id: session.user.id } });
  if (!user || !user.active) return null;
  return user;
}

export async function requireUser(callbackUrl = "/") {
  const user = await getUser();
  if (!user) redirect(`/masuk?callbackUrl=${encodeURIComponent(callbackUrl)}`);
  return user;
}

export async function requireStaff(roles = STAFF_ROLES) {
  const user = await requireUser("/panel");
  if (!roles.includes(user.role)) {
    redirect(STAFF_ROLES.includes(user.role) ? "/panel" : "/akun");
  }
  return user;
}

export function isStaff(user) {
  return Boolean(user && STAFF_ROLES.includes(user.role));
}

export function can(user, ...roles) {
  return Boolean(user && roles.includes(user.role));
}
