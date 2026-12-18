import { cookies } from "next/headers";
import { getUser } from "@/lib/session";
import { saveConnection } from "@/lib/google";

export async function GET(req) {
  const user = await getUser();
  if (user?.role !== "ADMIN") return new Response("forbidden", { status: 403 });
  const url = new URL(req.url);
  const jar = await cookies();
  const expected = jar.get("g_state")?.value;
  jar.delete("g_state");
  const back = new URL("/panel/pengaturan", process.env.AUTH_URL);
  if (!expected || url.searchParams.get("state") !== expected) {
    back.searchParams.set("google", "gagal");
    return Response.redirect(back);
  }
  try {
    await saveConnection(url.searchParams.get("code"));
    back.searchParams.set("google", "terhubung");
  } catch (err) {
    console.error("[google] callback:", err.message);
    back.searchParams.set("google", "gagal");
  }
  return Response.redirect(back);
}
