import { redirect } from "next/navigation";
import { signIn, devLoginEnabled, googleEnabled } from "@/auth";
import { Brand } from "@/components/Brand";
import { getUser, isStaff } from "@/lib/session";
import { prisma } from "@/lib/db";
import { ROLE_LABEL } from "@/lib/config";

export const metadata = { title: "Masuk" };

function safeCallback(url, fallback) {
  return typeof url === "string" && url.startsWith("/") && !url.startsWith("//") ? url : fallback;
}

export default async function SignInPage({ searchParams }) {
  const sp = await searchParams;
  const user = await getUser();
  if (user) redirect(safeCallback(sp.callbackUrl, isStaff(user) ? "/panel" : "/akun"));
  const callbackUrl = safeCallback(sp.callbackUrl, "/masuk");

  const demoUsers = devLoginEnabled
    ? await prisma.user.findMany({
        where: { OR: [{ email: { endsWith: "@mizani.test" } }, { role: "ADMIN" }] },
        orderBy: { role: "asc" },
      })
    : [];

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-4 py-12">
      <Brand />
      <h1 className="mt-8 text-3xl font-semibold">Masuk</h1>
      <p className="mt-2 text-sm text-muted">
        Client dan petugas masuk dengan akun Google. Akun petugas diaktifkan oleh Admin.
      </p>

      {sp.error && (
        <p role="alert" className="mt-4 rounded-md bg-urgent-soft px-3 py-2 text-sm text-urgent">
          Gagal masuk. Silakan coba lagi.
        </p>
      )}

      {googleEnabled ? (
        <form
          className="mt-6"
          action={async () => {
            "use server";
            await signIn("google", { redirectTo: callbackUrl });
          }}
        >
          <button className="btn-primary w-full py-3">Masuk dengan Google</button>
        </form>
      ) : (
        <p className="mt-6 rounded-md border border-line bg-surface px-3 py-2 text-sm text-muted">
          Login Google belum dikonfigurasi. Isi <code>AUTH_GOOGLE_ID</code> dan{" "}
          <code>AUTH_GOOGLE_SECRET</code> di
          <code> .env</code>.
        </p>
      )}

      {devLoginEnabled && (
        <section className="mt-10 border-t border-line pt-6">
          <h2 className="font-sans text-sm font-semibold">Login pengembangan</h2>
          <p className="hint">Hanya tampil saat AUTH_DEV_LOGIN=true di lingkungan non-produksi.</p>
          <div className="mt-4 grid gap-2">
            {demoUsers.map((u) => (
              <form
                key={u.id}
                action={async () => {
                  "use server";
                  await signIn("dev", {
                    email: u.email,
                    redirectTo: sp.callbackUrl ? callbackUrl : "/panel",
                  });
                }}
              >
                <button className="flex w-full items-center justify-between rounded-md border border-line bg-surface px-3 py-2 text-left text-sm hover:border-line-strong">
                  <span>{u.name}</span>
                  <span className="text-xs text-muted">{ROLE_LABEL[u.role]}</span>
                </button>
              </form>
            ))}
            <form
              className="mt-2 flex gap-2"
              action={async (fd) => {
                "use server";
                await signIn("dev", {
                  email: String(fd.get("email")),
                  name: String(fd.get("email")).split("@")[0],
                  role: "CLIENT",
                  redirectTo: sp.callbackUrl ? callbackUrl : "/akun",
                });
              }}
            >
              <input
                name="email"
                type="email"
                required
                placeholder="email@example.com"
                className="input"
              />
              <button className="btn-ghost shrink-0">Sebagai client</button>
            </form>
          </div>
        </section>
      )}
    </main>
  );
}
