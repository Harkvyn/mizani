import Link from "next/link";
import { Brand } from "@/components/Brand";
import { OFFICE } from "@/lib/config";
import { getUser, isStaff } from "@/lib/session";

export default async function PublicLayout({ children }) {
  const user = await getUser();
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <Brand />
          <nav className="flex items-center gap-2 text-sm">
            {user ? (
              <Link href={isStaff(user) ? "/panel" : "/akun"} className="btn-ghost btn-sm">
                {isStaff(user) ? "Panel petugas" : "Akun saya"}
              </Link>
            ) : (
              <Link href="/masuk" className="px-3 py-1.5 text-muted hover:text-ink">
                Masuk
              </Link>
            )}
            <Link href="/konsultasi" className="btn-primary btn-sm gap-0 whitespace-nowrap">
              Ajukan<span className="hidden sm:inline">&nbsp;konsultasi</span>
            </Link>
          </nav>
        </div>
      </header>
      <main className="flex-1">{children}</main>
      <footer className="border-t border-line">
        <div className="mx-auto grid max-w-6xl gap-6 px-4 py-10 text-sm text-muted sm:grid-cols-[1.4fr_1fr] sm:px-6">
          <div>
            <p className="font-serif text-base font-semibold text-ink">{OFFICE.fullName}</p>
            <p className="mt-2 max-w-sm">{OFFICE.address}</p>
            <a
              href={OFFICE.mapsUrl}
              target="_blank"
              rel="noreferrer"
              className="mt-1 inline-block underline underline-offset-4 hover:text-ink"
            >
              Buka di Google Maps
            </a>
          </div>
          <div className="space-y-1">
            <p>Senin–Jumat, 09.00–17.00 WIB</p>
            <p>
              WhatsApp:{" "}
              <a href={OFFICE.whatsappUrl} className="text-ink hover:underline">
                {OFFICE.whatsapp}
              </a>
            </p>
            <p>
              <Link href="/kebijakan-privasi" className="text-ink hover:underline">
                Kebijakan Privasi
              </Link>
            </p>
            <p>
              Email:{" "}
              <a href={`mailto:${OFFICE.email}`} className="text-ink hover:underline">
                {OFFICE.email}
              </a>
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
