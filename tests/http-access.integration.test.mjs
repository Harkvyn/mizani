import { test } from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import { spawn, execFileSync } from "node:child_process";
import { PrismaClient } from "@prisma/client";
import { encode } from "next-auth/jwt";

if (!process.env.HTTP_TEST_DATABASE_URL) {
  test(
    "otorisasi HTTP (set HTTP_TEST_DATABASE_URL setelah npm run build)",
    { skip: true },
    () => {},
  );
} else {
  await test("akses HTTP memeriksa role, kepemilikan, dan penugasan dari database", async (t) => {
    const schema = `http_${crypto.randomBytes(6).toString("hex")}`;
    const root = new PrismaClient({ datasourceUrl: process.env.HTTP_TEST_DATABASE_URL });
    const url = new URL(process.env.HTTP_TEST_DATABASE_URL);
    url.searchParams.set("schema", schema);
    const db = new PrismaClient({ datasourceUrl: url.toString() });
    const uploads = await fs.mkdtemp(path.join(os.tmpdir(), "mizani-access-"));
    const secret = crypto.randomBytes(32).toString("hex"),
      port = 55440,
      base = `http://127.0.0.1:${port}`;
    let server;
    t.after(async () => {
      if (server && server.exitCode === null) {
        const exited = new Promise((resolve) => server.once("exit", resolve));
        server.kill("SIGTERM");
        await exited;
      }
      await db.$disconnect();
      await root.$executeRawUnsafe(`DROP SCHEMA IF EXISTS "${schema}" CASCADE`);
      await root.$disconnect();
    });
    await root.$executeRawUnsafe(`CREATE SCHEMA "${schema}"`);
    const env = {
      ...process.env,
      DATABASE_URL: url.toString(),
      AUTH_SECRET: secret,
      AUTH_URL: base,
      AUTH_TRUST_HOST: "true",
      AUTH_DEV_LOGIN: "false",
      INTERNAL_CRON_ENABLED: "false",
      UPLOAD_DIR: uploads,
      TELEGRAM_BOT_TOKEN: "",
    };
    execFileSync(process.execPath, ["node_modules/prisma/build/index.js", "migrate", "deploy"], {
      cwd: new URL("..", import.meta.url),
      env,
      stdio: "pipe",
    });
    const users = {};
    for (const [name, role] of [
      ["admin", "ADMIN"],
      ["lead", "ADVOKAT"],
      ["member", "STAFF"],
      ["outsider", "ADVOKAT"],
      ["finance", "KEUANGAN"],
      ["client", "CLIENT"],
    ])
      users[name] = await db.user.create({ data: { name, role } });
    await db.practiceArea.create({ data: { id: 1, slug: "uji", name: "Uji", sortOrder: 1 } });
    const c = await db.case.create({
      data: {
        code: "PK-HTTP",
        title: "Perkara rahasia uji",
        description: "Catatan internal rahasia",
        clientId: users.client.id,
        leadLawyerId: users.lead.id,
        areaId: 1,
        entity: "MIZANI",
        type: "BERBAYAR",
        members: { create: { userId: users.member.id } },
      },
    });
    const docs = {};
    for (const name of ["internal", "shared", "proof"]) {
      await fs.writeFile(path.join(uploads, `${name}.txt`), name);
      docs[name] = await db.document.create({
        data: {
          caseId: c.id,
          uploadedById: users.admin.id,
          category: "Lainnya",
          filename: `${name}.txt`,
          storedName: `${name}.txt`,
          mimeType: "text/plain",
          size: name.length,
          sharedWithClient: name === "shared",
        },
      });
    }
    const inv = await db.invoice.create({
      data: {
        caseId: c.id,
        number: "INV-HTTP",
        total: 100n,
        installments: { create: { kind: "LUNAS", label: "Jasa", amount: 100n, sortOrder: 0 } },
      },
      include: { installments: true },
    });
    await db.payment.create({
      data: {
        installmentId: inv.installments[0].id,
        amount: 100n,
        paidAt: new Date(),
        submittedById: users.client.id,
        proofDocumentId: docs.proof.id,
      },
    });
    const cookies = {};
    for (const [name, user] of Object.entries(users))
      cookies[name] =
        `authjs.session-token=${await encode({ token: { uid: user.id, sub: user.id }, secret, salt: "authjs.session-token" })}`;
    let logs = "";
    server = spawn(
      process.execPath,
      [
        "node_modules/next/dist/bin/next",
        "start",
        "--hostname",
        "127.0.0.1",
        "--port",
        String(port),
      ],
      { cwd: new URL("..", import.meta.url), env, stdio: ["ignore", "pipe", "pipe"] },
    );
    server.stdout.on("data", (d) => {
      logs += d;
    });
    server.stderr.on("data", (d) => {
      logs += d;
    });
    for (let i = 0; i < 80; i++) {
      if (server.exitCode !== null) throw new Error(`Server uji berhenti: ${logs}`);
      if (
        await fetch(`${base}/api/health`)
          .then((r) => r.ok)
          .catch(() => false)
      )
        break;
      await new Promise((resolve) => setTimeout(resolve, 250));
      if (i === 79) throw new Error(`Server uji belum siap: ${logs}`);
    }
    const get = (route, user) =>
      fetch(`${base}${route}`, {
        redirect: "manual",
        headers: user ? { cookie: cookies[user] } : {},
      });
    for (const name of ["admin", "lead", "member"])
      assert.equal((await get(`/api/files/${docs.internal.id}`, name)).status, 200, name);
    for (const name of ["outsider", "finance", "client", null])
      assert.equal((await get(`/api/files/${docs.internal.id}`, name)).status, 404, String(name));
    assert.equal((await get(`/api/files/${docs.proof.id}`, "finance")).status, 200);
    assert.equal((await get(`/api/files/${docs.shared.id}`, "client")).status, 200);
    assert.equal((await get(`/panel/perkara/${c.id}`, "outsider")).status, 404);
    assert.equal((await get("/panel/perkara?status=semua", "outsider")).status, 200);
    assert.equal(
      (await (await get("/panel/perkara?status=semua", "outsider")).text()).includes(c.title),
      false,
    );
    const financePage = await get(`/panel/perkara/${c.id}`, "finance");
    assert.equal(financePage.status, 200);
    assert.equal((await financePage.text()).includes(c.description), false);
    assert.equal((await get("/panel/riwayat", "admin")).status, 200);
    assert.equal((await get("/panel/riwayat", "finance")).status, 307);
    await db.caseMember.delete({
      where: { caseId_userId: { caseId: c.id, userId: users.member.id } },
    });
    assert.equal((await get(`/api/files/${docs.internal.id}`, "member")).status, 404);
    await db.user.update({ where: { id: users.lead.id }, data: { active: false } });
    assert.equal((await get(`/api/files/${docs.internal.id}`, "lead")).status, 404);
  });
}
