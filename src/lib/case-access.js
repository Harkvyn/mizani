const STAFF = ["ADMIN", "ADVOKAT", "STAFF", "KEUANGAN"];

export function teamWhere(user) {
  return { OR: [{ leadLawyerId: user.id }, { members: { some: { userId: user.id } } }] };
}

export function canAccessCaseTeam(user, c) {
  return Boolean(
    user &&
    user.active !== false &&
    c &&
    STAFF.includes(user.role) &&
    (user.role === "ADMIN" ||
      c.leadLawyerId === user.id ||
      c.members?.some((m) => m.userId === user.id)),
  );
}

// Keuangan memiliki akses tagihan lintas perkara, bukan dokumen internal.
export function caseWhere(user) {
  return ["ADMIN", "KEUANGAN"].includes(user.role) ? {} : teamWhere(user);
}

export function documentAllowed(user, doc, c) {
  if (!user || user.active === false || !c) return false;
  if (canAccessCaseTeam(user, c)) return true;
  if (user.role === "KEUANGAN" && doc.payment) return true;
  return c.clientId === user.id && (doc.sharedWithClient || doc.uploadedById === user.id);
}
