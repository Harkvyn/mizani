import { prisma } from "@/lib/db";
import { getUser } from "@/lib/session";
import { canAccessDocument, readStoredFile } from "@/lib/files";

export async function GET(req, { params }) {
  const { id } = await params;
  const user = await getUser();
  const doc = await prisma.document.findUnique({ where: { id } });
  if (!doc || !(await canAccessDocument(user, doc)))
    return new Response("Tidak ditemukan", { status: 404 });
  const data = await readStoredFile(doc.storedName).catch(() => null);
  if (!data) return new Response("File tidak ditemukan di penyimpanan", { status: 404 });
  const inline = new URL(req.url).searchParams.has("lihat");
  return new Response(data, {
    headers: {
      "content-type": doc.mimeType,
      "content-disposition": `${inline ? "inline" : "attachment"}; filename*=UTF-8''${encodeURIComponent(doc.filename)}`,
      "cache-control": "private, no-store",
      "x-content-type-options": "nosniff",
    },
  });
}
