import { test } from "node:test";
import assert from "node:assert/strict";
import { canAccessCaseTeam, documentAllowed, caseWhere } from "../src/lib/case-access.js";
import { snapshot, changeReason } from "../src/lib/audit.js";

const c = { clientId: "client", leadLawyerId: "lead", members: [{ userId: "member" }] };
const internal = { uploadedById: "outsider", sharedWithClient: false };
test("dokumen internal dibatasi ke Admin, advokat utama, dan anggota tim", () => {
  for (const [id, role] of [
    ["admin", "ADMIN"],
    ["lead", "ADVOKAT"],
    ["member", "STAFF"],
  ])
    assert.equal(documentAllowed({ id, role }, internal, c), true);
  for (const role of ["ADVOKAT", "STAFF", "KEUANGAN", "CLIENT"])
    assert.equal(documentAllowed({ id: "outsider", role }, internal, c), false);
  assert.equal(documentAllowed(null, internal, c), false);
  assert.equal(documentAllowed({ id: "admin", role: "ADMIN", active: false }, internal, c), false);
  assert.equal(documentAllowed({ id: "admin", role: "ADMIN" }, internal, null), false);
});
test("Keuangan di luar tim hanya boleh membuka bukti pembayaran", () => {
  const user = { id: "finance", role: "KEUANGAN" };
  assert.equal(canAccessCaseTeam(user, c), false);
  assert.equal(documentAllowed(user, { ...internal, payment: { id: "payment" } }, c), true);
  assert.equal(documentAllowed(user, { ...internal, category: "Bukti transfer" }, c), false);
  assert.equal(documentAllowed(user, internal, { ...c, members: [{ userId: user.id }] }), true);
});
test("client hanya dapat membaca unggahan sendiri atau dokumen yang dibagikan di perkaranya", () => {
  const user = { id: "client", role: "CLIENT" };
  assert.equal(documentAllowed(user, internal, c), false);
  assert.equal(documentAllowed(user, { ...internal, sharedWithClient: true }, c), true);
  assert.equal(documentAllowed(user, { ...internal, uploadedById: user.id }, c), true);
  assert.equal(
    documentAllowed(user, { ...internal, sharedWithClient: true }, { ...c, clientId: "other" }),
    false,
  );
});
test("pencabutan anggota langsung menghapus akses, filter daftar tidak bergantung parameter UI", () => {
  const user = { id: "member", role: "ADVOKAT" };
  assert.equal(canAccessCaseTeam(user, c), true);
  assert.equal(canAccessCaseTeam(user, { ...c, members: [] }), false);
  assert.deepEqual(caseWhere(user), {
    OR: [{ leadLawyerId: user.id }, { members: { some: { userId: user.id } } }],
  });
});
test("snapshot menyimpan nominal besar dan alasan divalidasi", () => {
  assert.deepEqual(snapshot({ amount: 9007199254740993n }), { amount: "9007199254740993" });
  const fd = new FormData();
  assert.equal(changeReason(fd), null);
  fd.set("reason", "Koreksi sesuai persetujuan client");
  assert.equal(changeReason(fd), "Koreksi sesuai persetujuan client");
});
