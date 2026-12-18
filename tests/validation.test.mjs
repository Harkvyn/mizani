import { test } from "node:test";
import assert from "node:assert/strict";
import { caseSchema } from "../src/lib/validation/case.js";
import { intakeSchema } from "../src/lib/validation/intake.js";

const caseInput = {
  title: "  Pendampingan hukum  ",
  entity: "MIZANI",
  type: "BERBAYAR",
  leadLawyerId: "lawyer-1",
  areaId: "4",
  clientId: "client-1",
};

const intakeInput = {
  areaId: "4",
  urgency: "NORMAL",
  docStatus: "ADA",
  summary: "  Saya membutuhkan pendampingan hukum untuk perkara keluarga.  ",
  contactName: "  Client Contoh  ",
  contactPhone: "0812 3456 7890",
  contactCity: "Malang",
  channel: "MEET",
};

test("validasi perkara mengubah area form menjadi angka dan merapikan judul", () => {
  const parsed = caseSchema.parse(caseInput);
  assert.equal(parsed.areaId, 4);
  assert.equal(parsed.title, "Pendampingan hukum");
  assert.equal(parsed.description, undefined);
});

test("perkara menolak area di luar daftar, enum tidak valid, dan referensi kosong", () => {
  for (const patch of [
    { areaId: "0" },
    { areaId: "9" },
    { areaId: "1.5" },
    { entity: "UNKNOWN" },
    { type: "UNKNOWN" },
    { leadLawyerId: "" },
    { clientId: "" },
  ]) {
    assert.equal(caseSchema.safeParse({ ...caseInput, ...patch }).success, false);
  }
});

test("pesan validasi judul tetap dapat ditampilkan oleh server action", () => {
  const parsed = caseSchema.safeParse({ ...caseInput, title: " " });
  assert.equal(parsed.success, false);
  assert.equal(parsed.error.issues[0].message, "Judul minimal 3 karakter");
});

test("pengajuan menerima format WhatsApp lokal dan internasional", () => {
  for (const contactPhone of ["0812 3456 7890", "+6281234567890", "6281234567890"]) {
    const parsed = intakeSchema.parse({ ...intakeInput, contactPhone });
    assert.equal(parsed.areaId, 4);
    assert.equal(parsed.contactName, "Client Contoh");
    assert.equal(parsed.summary, intakeInput.summary.trim());
  }
});

test("pengajuan menolak nomor, urgensi, dan channel yang tidak valid", () => {
  for (const patch of [
    { contactPhone: "12345" },
    { contactPhone: "+14155552671" },
    { urgency: "UNKNOWN" },
    { channel: "UNKNOWN" },
    { docStatus: "UNKNOWN" },
    { areaId: "9" },
  ]) {
    assert.equal(intakeSchema.safeParse({ ...intakeInput, ...patch }).success, false);
  }
});

test("pengajuan menolak ringkasan kosong dan teks yang melewati batas", () => {
  for (const patch of [
    { summary: " " },
    { summary: "a".repeat(5001) },
    { contactName: "a".repeat(121) },
  ]) {
    assert.equal(intakeSchema.safeParse({ ...intakeInput, ...patch }).success, false);
  }
  const parsed = intakeSchema.safeParse({ ...intakeInput, summary: " " });
  assert.equal(parsed.error.issues[0].message, "Ringkasan minimal 20 karakter");
});
