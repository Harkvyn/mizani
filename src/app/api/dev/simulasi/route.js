import { devLoginEnabled } from "@/auth";
import { prisma } from "@/lib/db";
import { createConsultation } from "@/lib/scheduler";

// Hanya pengembangan: membuat pengajuan contoh lewat jalur yang sama dengan form client.
export async function POST(req) {
  if (!devLoginEnabled) return new Response("Not found", { status: 404 });
  const body = await req.json();
  const email = (body.email || "client.demo@mizani.test").toLowerCase();
  const client = await prisma.user.upsert({
    where: { email },
    update: {},
    create: { email, name: body.contactName || "Client Demo", role: "CLIENT" },
  });
  const c = await createConsultation(
    {
      areaId: body.areaId ?? 1,
      urgency: body.urgency ?? "NORMAL",
      docStatus: body.docStatus ?? "ADA",
      summary: body.summary ?? "Pengajuan contoh untuk pengujian penjadwalan otomatis.",
      channel: body.channel ?? "MEET",
      contactName: body.contactName ?? "Client Demo",
      contactPhone: body.contactPhone ?? "081234567890",
      contactCity: body.contactCity ?? "Malang",
    },
    client.id,
  );
  return Response.json({
    code: c.code,
    lawyer: c.assignedTo?.name ?? null,
    start: c.appointment?.startAt ?? null,
    flagged: c.flagged,
    flagReason: c.flagReason,
  });
}
