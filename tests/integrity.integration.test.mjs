import { test } from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import { execFileSync } from "node:child_process";
import { PrismaClient } from "@prisma/client";
import { decidePayment, transitionProposal, ConflictError } from "../src/lib/integrity.js";
import { audit } from "../src/lib/audit.js";
import { deliverReminder } from "../src/lib/reminders.js";

const url = process.env.INTEGRITY_DATABASE_URL;
if (!url) {
  test(
    "integrasi PostgreSQL (set INTEGRITY_DATABASE_URL untuk menjalankan)",
    { skip: true },
    () => {},
  );
} else {
  await test("Integritas PostgreSQL", async (suite) => {
    const schema = `integrity_${crypto.randomBytes(8).toString("hex")}`;
    const root = new PrismaClient({ datasourceUrl: url });
    await root.$executeRawUnsafe(`CREATE SCHEMA "${schema}"`);
    const target = new URL(url);
    target.searchParams.set("schema", schema);
    const db = new PrismaClient({ datasourceUrl: target.toString() });
    suite.after(async () => {
      await db.$disconnect();
      await root.$executeRawUnsafe(`DROP SCHEMA "${schema}" CASCADE`);
      await root.$disconnect();
    });
    execFileSync(process.execPath, ["node_modules/prisma/build/index.js", "migrate", "deploy"], {
      cwd: new URL("..", import.meta.url),
      env: { ...process.env, DATABASE_URL: target.toString() },
      stdio: "pipe",
    });
    const admin = await db.user.create({ data: { role: "ADMIN", name: "Admin uji" } });
    const client = await db.user.create({ data: { role: "CLIENT", name: "Client uji" } });
    const lawyer = await db.user.create({ data: { role: "ADVOKAT", name: "Advokat uji" } });
    await db.practiceArea.create({ data: { id: 1, slug: "uji", name: "Uji", sortOrder: 1 } });
    async function fixture(status = "DISETUJUI") {
      const c = await db.case.create({
        data: {
          code: crypto.randomUUID(),
          title: "Perkara uji",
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
          scope: "Pengujian integritas transaksi",
          total: 1000n,
          status,
          items: { create: { kind: "LUNAS", label: "Jasa", amount: 1000n, sortOrder: 0 } },
        },
      });
      if (status !== "DISETUJUI") return { c, proposal };
      const inv = await db.invoice.create({
        data: {
          caseId: c.id,
          proposalId: proposal.id,
          number: crypto.randomUUID(),
          total: 1000n,
          installments: { create: { kind: "LUNAS", label: "Jasa", amount: 1000n, sortOrder: 0 } },
        },
        include: { installments: true },
      });
      const payment = await db.payment.create({
        data: {
          installmentId: inv.installments[0].id,
          amount: 1000n,
          paidAt: new Date(),
          submittedById: client.id,
        },
      });
      return { c, proposal, inv, payment };
    }
    await suite.test(
      "dua keputusan pembayaran serentak hanya menghasilkan satu keputusan dan satu efek lanjutan",
      async () => {
        for (let i = 0; i < 10; i++) {
          const { payment } = await fixture();
          const notifications = [];
          const attempt = async (data) => {
            const r = await decidePayment(db, admin, payment.id, data, "Uji keputusan serentak");
            notifications.push(r.after.status);
            return r;
          };
          const results = await Promise.allSettled([
            attempt({ status: "TERVERIFIKASI", amount: 1000n }),
            attempt({ status: "DITOLAK", rejectReason: "Bukti tidak sesuai" }),
          ]);
          assert.equal(
            results.filter((r) => r.status === "fulfilled").length,
            1,
            results.map((r) => r.reason?.message).join("\n"),
          );
          assert.equal(
            results.filter((r) => r.status === "rejected" && r.reason instanceof ConflictError)
              .length,
            1,
          );
          assert.equal(notifications.length, 1);
          assert.equal(await db.auditLog.count({ where: { entityId: payment.id } }), 1);
        }
      },
    );
    await suite.test(
      "verifikasi dua pembayaran satu invoice menghitung total secara konsisten",
      async () => {
        const { inv, payment } = await fixture();
        const other = await db.payment.create({
          data: {
            installmentId: payment.installmentId,
            amount: 600n,
            paidAt: new Date(),
            submittedById: client.id,
          },
        });
        await Promise.all([
          decidePayment(
            db,
            admin,
            payment.id,
            { status: "TERVERIFIKASI", amount: 400n },
            "Uji transfer pertama",
          ),
          decidePayment(
            db,
            admin,
            other.id,
            { status: "TERVERIFIKASI", amount: 600n },
            "Uji transfer kedua",
          ),
        ]);
        assert.equal(
          (await db.invoice.findUniqueOrThrow({ where: { id: inv.id } })).status,
          "LUNAS",
        );
      },
    );
    await suite.test(
      "kegagalan penulisan audit membatalkan keputusan dan perhitungan invoice",
      async () => {
        const { inv, payment } = await fixture();
        await assert.rejects(
          decidePayment(
            db,
            {},
            payment.id,
            { status: "TERVERIFIKASI", amount: 1000n },
            "Uji rollback",
          ),
        );
        assert.equal(
          (await db.payment.findUniqueOrThrow({ where: { id: payment.id } })).status,
          "MENUNGGU",
        );
        assert.equal(
          (await db.invoice.findUniqueOrThrow({ where: { id: inv.id } })).status,
          "TERKIRIM",
        );
      },
    );
    await suite.test(
      "proposal disetujui tidak bisa dikirim ulang, ditolak, atau ditarik; invoice tetap",
      async () => {
        const { proposal } = await fixture("TERKIRIM");
        await transitionProposal(
          db,
          client,
          proposal.id,
          "TERKIRIM",
          "DISETUJUI",
          "Persetujuan client",
        );
        const inv = await db.invoice.findUniqueOrThrow({ where: { proposalId: proposal.id } });
        for (const [from, to] of [
          ["DRAFT", "TERKIRIM"],
          ["TERKIRIM", "DITOLAK"],
          ["TERKIRIM", "DRAFT"],
        ])
          await assert.rejects(
            transitionProposal(db, admin, proposal.id, from, to, "Uji status final"),
            ConflictError,
          );
        assert.equal(
          (await db.proposal.findUniqueOrThrow({ where: { id: proposal.id } })).status,
          "DISETUJUI",
        );
        assert.equal(
          (await db.invoice.findUniqueOrThrow({ where: { proposalId: proposal.id } })).id,
          inv.id,
        );
      },
    );
    await suite.test(
      "persetujuan vs penolakan/revisi serentak menjaga invoice dan proposal konsisten",
      async () => {
        for (const targetStatus of ["DITOLAK", "DRAFT"]) {
          const { proposal } = await fixture("TERKIRIM");
          const result = await Promise.allSettled([
            transitionProposal(
              db,
              client,
              proposal.id,
              "TERKIRIM",
              "DISETUJUI",
              "Persetujuan client",
            ),
            transitionProposal(
              db,
              admin,
              proposal.id,
              "TERKIRIM",
              targetStatus,
              "Revisi atau penolakan",
            ),
          ]);
          assert.equal(result.filter((r) => r.status === "fulfilled").length, 1);
          const current = await db.proposal.findUniqueOrThrow({ where: { id: proposal.id } });
          assert.equal(
            await db.invoice.count({ where: { proposalId: proposal.id } }),
            current.status === "DISETUJUI" ? 1 : 0,
          );
        }
      },
    );
    await suite.test(
      "audit menyimpan nominal lama/baru dan tidak bisa diubah, dihapus, atau ditruncate",
      async () => {
        await db.$transaction(async (tx) => {
          await audit(
            tx,
            admin,
            "Installment",
            "uji-nominal",
            "UPDATE",
            { amount: 1000n },
            { amount: 900n },
            "Koreksi kesepakatan",
          );
        });
        const log = await db.auditLog.findFirstOrThrow({ where: { entityId: "uji-nominal" } });
        assert.equal(log.before.amount, "1000");
        assert.equal(log.after.amount, "900");
        await assert.rejects(
          db.auditLog.update({ where: { id: log.id }, data: { reason: "timpa" } }),
        );
        await assert.rejects(db.auditLog.delete({ where: { id: log.id } }));
        await assert.rejects(db.$executeRawUnsafe('TRUNCATE "AuditLog"'));
      },
    );
    await suite.test(
      "pengeluaran dan timeline hanya dapat diarsipkan; DELETE ditolak database",
      async () => {
        const { c } = await fixture("DRAFT");
        const expense = await db.expense.create({
          data: {
            kind: "BIAYA_PERKARA",
            entity: "MIZANI",
            caseId: c.id,
            amount: 100n,
            date: new Date(),
            note: "Transport",
            createdById: admin.id,
          },
        });
        const entry = await db.timelineEntry.create({
          data: { caseId: c.id, date: new Date(), title: "Tahapan", createdById: admin.id },
        });
        await assert.rejects(db.expense.delete({ where: { id: expense.id } }));
        await assert.rejects(db.timelineEntry.delete({ where: { id: entry.id } }));
        await db.expense.update({ where: { id: expense.id }, data: { archivedAt: new Date() } });
        await db.timelineEntry.update({
          where: { id: entry.id },
          data: { archivedAt: new Date() },
        });
        assert.equal(await db.expense.count({ where: { id: expense.id, archivedAt: null } }), 0);
        assert.equal(
          await db.timelineEntry.count({ where: { id: entry.id, archivedAt: null } }),
          0,
        );
      },
    );
    await suite.test(
      "cron serentak dan retry parsial tidak mengulang penerima yang berhasil",
      async () => {
        const consult = await db.consultation.create({
          data: {
            code: crypto.randomUUID(),
            clientId: client.id,
            areaId: 1,
            urgency: "NORMAL",
            docStatus: "ADA",
            summary: "Uji",
            channel: "MEET",
            contactName: "Client",
            contactPhone: "080000",
            contactCity: "Bandung",
          },
        });
        const a = await db.appointment.create({
          data: {
            consultationId: consult.id,
            lawyerId: lawyer.id,
            startAt: new Date(Date.now() + 86400000),
            endAt: new Date(Date.now() + 88200000),
          },
        });
        const calls = [];
        const notify = async (id) => {
          calls.push(id);
          await new Promise((resolve) => setTimeout(resolve, 20));
          return { ok: id === lawyer.id };
        };
        await Promise.all([
          deliverReminder(db, a.id, notify, () => "test"),
          deliverReminder(db, a.id, notify, () => "test"),
        ]);
        assert.deepEqual(calls, [lawyer.id, client.id]);
        assert.equal(
          (await db.appointment.findUniqueOrThrow({ where: { id: a.id } })).reminderSentAt,
          null,
        );
        await deliverReminder(
          db,
          a.id,
          async (id) => {
            calls.push(id);
            return { ok: true };
          },
          () => "test",
        );
        assert.deepEqual(calls, [lawyer.id, client.id, client.id]);
        assert.ok((await db.appointment.findUniqueOrThrow({ where: { id: a.id } })).reminderSentAt);
      },
    );
  });
}
