// Snapshot JSON menyimpan nominal BigInt sebagai string, tanpa kehilangan presisi.
export function snapshot(value) {
  return value == null
    ? undefined
    : JSON.parse(JSON.stringify(value, (_, v) => (typeof v === "bigint" ? v.toString() : v)));
}

export function audit(tx, user, entity, entityId, action, before, after, reason, caseId = null) {
  return tx.auditLog.create({
    data: {
      actorId: user.id,
      actorName: user.name || user.email || user.id,
      actorRole: user.role,
      entity,
      entityId,
      action,
      caseId,
      before: snapshot(before),
      after: snapshot(after),
      reason,
    },
  });
}

export function changeReason(fd) {
  const reason = String(fd.get("reason") || "").trim();
  return reason.length >= 5 && reason.length <= 1000 ? reason : null;
}

// Semua perubahan pada satu invoice/perkara memakai kunci yang sama.
export async function lockResource(tx, resource) {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${resource}, 0))`;
}
