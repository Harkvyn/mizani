ALTER TABLE "Expense" ADD COLUMN "archivedAt" TIMESTAMP(3);
ALTER TABLE "TimelineEntry" ADD COLUMN "archivedAt" TIMESTAMP(3);
ALTER TABLE "Appointment" ADD COLUMN "reminderAttemptedAt" TIMESTAMP(3), ADD COLUMN "reminderLawyerSentAt" TIMESTAMP(3), ADD COLUMN "reminderClientSentAt" TIMESTAMP(3);
UPDATE "Appointment" SET "reminderLawyerSentAt" = "reminderSentAt", "reminderClientSentAt" = "reminderSentAt" WHERE "reminderSentAt" IS NOT NULL;
CREATE TABLE "AuditLog" (
 "id" TEXT NOT NULL PRIMARY KEY, "actorId" TEXT NOT NULL, "actorName" TEXT NOT NULL,
 "actorRole" TEXT NOT NULL, "entity" TEXT NOT NULL, "entityId" TEXT NOT NULL,
 "caseId" TEXT, "action" TEXT NOT NULL, "before" JSONB, "after" JSONB,
 "reason" TEXT NOT NULL, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "AuditLog_createdAt_id_idx" ON "AuditLog"("createdAt", "id");
CREATE INDEX "AuditLog_entity_entityId_idx" ON "AuditLog"("entity", "entityId");
CREATE INDEX "AuditLog_caseId_idx" ON "AuditLog"("caseId");
CREATE FUNCTION mizani_preserve_history() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN RAISE EXCEPTION 'Riwayat tidak boleh diubah atau dihapus'; END;
$$;
CREATE TRIGGER audit_append_only BEFORE UPDATE OR DELETE OR TRUNCATE ON "AuditLog" FOR EACH STATEMENT EXECUTE FUNCTION mizani_preserve_history();
CREATE TRIGGER expense_preserve BEFORE DELETE OR TRUNCATE ON "Expense" FOR EACH STATEMENT EXECUTE FUNCTION mizani_preserve_history();
CREATE TRIGGER timeline_preserve BEFORE DELETE OR TRUNCATE ON "TimelineEntry" FOR EACH STATEMENT EXECUTE FUNCTION mizani_preserve_history();
