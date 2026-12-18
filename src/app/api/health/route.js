// Liveness probe: tetap tersedia sebelum migrasi pertama dan tanpa akses data user.
export const dynamic = "force-dynamic";

export function GET() {
  return Response.json({ status: "ok" }, { headers: { "cache-control": "no-store" } });
}
