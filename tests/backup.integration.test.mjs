import { test } from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import { execFileSync } from "node:child_process";
import { PrismaClient } from "@prisma/client";
import { audit } from "../src/lib/audit.js";

if (!process.env.BACKUP_TEST_DATABASE_URL) {
  test(
    "backup/restore PostgreSQL (set BACKUP_TEST_DATABASE_URL dan sediakan pg_dump/pg_restore)",
    { skip: true },
    () => {},
  );
} else {
  await test("backup dan restore database + file cocok, termasuk arsip dan audit", async (t) => {
    const root = new PrismaClient({ datasourceUrl: process.env.BACKUP_TEST_DATABASE_URL });
    const suffix = crypto.randomBytes(6).toString("hex");
    const sourceName = `backup_source_${suffix}`,
      targetName = `backup_target_${suffix}`;
    const source = new URL(process.env.BACKUP_TEST_DATABASE_URL),
      target = new URL(source);
    source.pathname = `/${sourceName}`;
    target.pathname = `/${targetName}`;
    source.search = "";
    target.search = "";
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), "mizani-restore-"));
    const uploads = path.join(dir, "source-uploads"),
      restoredUploads = path.join(dir, "restored-uploads"),
      backup = path.join(dir, "backup");
    const db = new PrismaClient({ datasourceUrl: source.toString() });
    const restored = new PrismaClient({ datasourceUrl: target.toString() });
    t.after(async () => {
      await db.$disconnect();
      await restored.$disconnect();
      await root.$executeRawUnsafe(`DROP DATABASE IF EXISTS "${sourceName}" WITH (FORCE)`);
      await root.$executeRawUnsafe(`DROP DATABASE IF EXISTS "${targetName}" WITH (FORCE)`);
      await root.$disconnect();
    });
    await root.$executeRawUnsafe(`CREATE DATABASE "${sourceName}"`);
    await root.$executeRawUnsafe(`CREATE DATABASE "${targetName}"`);
    const env = {
      ...process.env,
      DATABASE_URL: source.toString(),
      UPLOAD_DIR: uploads,
      RESTORE_DATABASE_URL: target.toString(),
      RESTORE_UPLOAD_DIR: restoredUploads,
    };
    const run = (args) =>
      execFileSync(process.execPath, args, {
        cwd: new URL("..", import.meta.url),
        env,
        stdio: "pipe",
      }).toString();
    run(["node_modules/prisma/build/index.js", "migrate", "deploy"]);
    await fs.mkdir(uploads);
    const content = Buffer.from("Bukti transfer uji pemulihan MIZANI\n");
    await fs.writeFile(path.join(uploads, "proof.txt"), content);
    const admin = await db.user.create({ data: { name: "Admin Uji", role: "ADMIN" } });
    const client = await db.user.create({ data: { name: "Client Uji", role: "CLIENT" } });
    const lawyer = await db.user.create({ data: { name: "Advokat Uji", role: "ADVOKAT" } });
    await db.practiceArea.create({ data: { id: 1, slug: "uji", name: "Uji", sortOrder: 1 } });
    const c = await db.case.create({
      data: {
        code: "PK-RESTORE",
        title: "Perkara uji restore",
        clientId: client.id,
        leadLawyerId: lawyer.id,
        areaId: 1,
        entity: "MIZANI",
        type: "BERBAYAR",
      },
    });
    const proposal = await db.proposal.create({
      data: {
        caseId: c.id,
        scope: "Lingkup jasa uji",
        total: 9007199254740993n,
        status: "DISETUJUI",
        items: {
          create: { kind: "LUNAS", label: "Jasa", amount: 9007199254740993n, sortOrder: 0 },
        },
      },
    });
    const inv = await db.invoice.create({
      data: {
        caseId: c.id,
        proposalId: proposal.id,
        number: "INV-RESTORE",
        total: 9007199254740993n,
        status: "LUNAS",
        installments: {
          create: { kind: "LUNAS", label: "Jasa", amount: 9007199254740993n, sortOrder: 0 },
        },
      },
      include: { installments: true },
    });
    const doc = await db.document.create({
      data: {
        caseId: c.id,
        uploadedById: client.id,
        category: "Bukti transfer",
        filename: "proof.txt",
        storedName: "proof.txt",
        mimeType: "text/plain",
        size: content.length,
      },
    });
    await db.payment.create({
      data: {
        installmentId: inv.installments[0].id,
        amount: 9007199254740993n,
        paidAt: new Date(),
        submittedById: client.id,
        status: "TERVERIFIKASI",
        proofDocumentId: doc.id,
      },
    });
    await db.expense.create({
      data: {
        kind: "BIAYA_PERKARA",
        entity: "MIZANI",
        caseId: c.id,
        amount: 100n,
        date: new Date(),
        note: "Arsip uji",
        createdById: admin.id,
        archivedAt: new Date(),
      },
    });
    await db.timelineEntry.create({
      data: {
        caseId: c.id,
        date: new Date(),
        title: "Arsip tahapan",
        createdById: admin.id,
        archivedAt: new Date(),
      },
    });
    await audit(
      db,
      admin,
      "Installment",
      inv.installments[0].id,
      "UPDATE",
      { amount: 9007199254740992n },
      { amount: 9007199254740993n },
      "Koreksi uji",
      c.id,
    );
    const backupResult = JSON.parse(run(["scripts/backup.mjs", backup]));
    assert.equal(backupResult.ok, true);
    await fs.writeFile(path.join(backup, "uploads", "proof.txt"), "berkas rusak");
    assert.throws(() => run(["scripts/restore-check.mjs", backup]), /Command failed/);
    assert.equal(
      (await restored.$queryRaw`SELECT tablename FROM pg_tables WHERE schemaname = 'public'`)
        .length,
      0,
    );
    await fs.writeFile(path.join(backup, "uploads", "proof.txt"), content);
    const result = JSON.parse(run(["scripts/restore-check.mjs", backup]));
    assert.equal(result.ok, true);
    assert.equal(result.documents, 1);
    assert.equal(
      (await restored.invoice.findUniqueOrThrow({ where: { id: inv.id } })).total,
      9007199254740993n,
    );
    assert.equal(await restored.expense.count({ where: { archivedAt: { not: null } } }), 1);
    assert.equal(await restored.timelineEntry.count({ where: { archivedAt: { not: null } } }), 1);
    const log = await restored.auditLog.findFirstOrThrow();
    assert.equal(log.before.amount, "9007199254740992");
    await assert.rejects(restored.auditLog.delete({ where: { id: log.id } }));
    assert.deepEqual(await fs.readFile(path.join(restoredUploads, "proof.txt")), content);
    assert.throws(() => run(["scripts/restore-check.mjs", backup]), /Command failed/);
    if (process.env.RESTORE_EVIDENCE_FILE)
      await fs.writeFile(
        process.env.RESTORE_EVIDENCE_FILE,
        JSON.stringify(
          {
            ...result,
            environment: "PostgreSQL sementara; data sintetis",
            archivePreserved: true,
            auditProtected: true,
            bigintExact: true,
            overwriteRefused: true,
          },
          null,
          2,
        ),
      );
    console.log(`Bukti restore: ${path.join(restoredUploads, "restore-evidence.json")}`);
  });
}
