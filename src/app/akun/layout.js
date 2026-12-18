import Link from "next/link";
import { Brand } from "@/components/Brand";
import { requireUser, isStaff } from "@/lib/session";
import { signOutAction } from "@/app/actions/auth";

export default async function AkunLayout({ children }) {
  const user = await requireUser("/akun");
  return (
    <div className="min-h-dvh">
      <header className="border-b border-line">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6">
          <Brand href="/akun" sub="Akun client" />
          <div className="flex items-center gap-2 text-sm">
            {isStaff(user) && (
              <Link href="/panel" className="btn-ghost btn-sm">
                Panel petugas
              </Link>
            )}
            <span className="hidden text-muted sm:inline">{user.name || user.email}</span>
            <form action={signOutAction}>
              <button className="px-2 py-1.5 text-muted hover:text-ink">Keluar</button>
            </form>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6 sm:py-10">{children}</main>
    </div>
  );
}
