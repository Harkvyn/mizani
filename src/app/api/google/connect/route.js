import crypto from "node:crypto";
import { cookies } from "next/headers";
import { getUser } from "@/lib/session";
import { getConnectUrl, googleConfigured } from "@/lib/google";

export async function GET() {
  const user = await getUser();
  if (user?.role !== "ADMIN") return new Response("forbidden", { status: 403 });
  if (!googleConfigured())
    return new Response("AUTH_GOOGLE_ID / AUTH_GOOGLE_SECRET belum diisi", { status: 400 });
  const state = crypto.randomBytes(16).toString("hex");
  (await cookies()).set("g_state", state, {
    httpOnly: true,
    sameSite: "lax",
    maxAge: 600,
    path: "/",
  });
  return Response.redirect(getConnectUrl(state));
}
