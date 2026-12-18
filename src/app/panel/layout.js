import Link from "next/link";
import { Search, LogOut, ExternalLink } from "lucide-react";
import { Brand } from "@/components/Brand";
import { PanelNav } from "@/components/PanelNav";
import { requireStaff } from "@/lib/session";
import { prisma } from "@/lib/db";
import { ROLE_LABEL } from "@/lib/config";
import { signOutAction } from "@/app/actions/auth";

function Avatar({ user, size = 36 }) {
  const initials = (user.name || user.email || "?")
    .split(/\s+/)
    .filter((w) => /^\p{L}/u.test(w))
    .slice(0, 2)
    .map((s) => s[0]?.toUpperCase())
    .join("");
  if (user.image) {
    // Foto Google (lh3.googleusercontent.com) menolak permintaan yang membawa referrer
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={user.image}
        alt=""
        width={size}
        height={size}
        referrerPolicy="no-referrer"
        className="rounded-full object-cover"
        style={{ width: size, height: size }}
      />
    );
  }
  return (
    <span
      className="grid place-items-center rounded-full bg-accent-soft text-xs font-semibold text-accent"
      style={{ width: size, height: size }}
      aria-hidden
    >
      {initials}
    </span>
  );
}

export default async function PanelLayout({ children }) {
  const user = await requireStaff();
  const r = user.role;
  const scheduling = ["ADMIN", "ADVOKAT", "STAFF"].includes(r);
  const [flagged, pendingPayments] = await Promise.all([
    prisma.consultation.count({
      where: { OR: [{ flagged: true }, { assignedToId: null, status: "BARU" }] },
    }),
    ["ADMIN", "KEUANGAN"].includes(r) ? prisma.payment.count({ where: { status: "MENUNGGU" } }) : 0,
  ]);

  const items = [
    { href: "/panel", label: "Dashboard", icon: "dashboard" },
    scheduling && { href: "/panel/jadwal", label: "Schedule", icon: "schedule" },
    scheduling && {
      href: "/panel/konsultasi",
      label: "Consultations",
      icon: "consultations",
      badge: flagged,
    },
    { href: "/panel/perkara", label: "Cases", icon: "cases" },
    ["ADMIN", "KEUANGAN"].includes(r) && {
      href: "/panel/keuangan",
      label: "Finance",
      icon: "finance",
      badge: pendingPayments,
    },
    r === "ADMIN" && { href: "/panel/pengguna", label: "Users", icon: "users" },
    r === "ADMIN" && { href: "/panel/riwayat", label: "Riwayat perubahan", icon: "history" },
    r === "ADMIN" && { href: "/panel/pengaturan", label: "Settings", icon: "settings" },
    { href: "/panel/profil", label: "Profile", icon: "profile" },
  ].filter(Boolean);

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[16rem_1fr]">
      <aside className="border-b border-line bg-surface lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col lg:border-r lg:border-b-0">
        <div className="flex items-center justify-between gap-3 px-4 pt-4 lg:px-6 lg:pt-6">
          <Brand href="/panel" sub="Office panel" />
          <Link href="/panel/profil" className="lg:hidden" aria-label="Profile">
            <Avatar user={user} size={32} />
          </Link>
        </div>
        <div className="px-3 py-3 lg:mt-6 lg:flex-1 lg:px-4">
          <PanelNav items={items} />
        </div>
        <div className="hidden border-t border-line px-4 py-4 lg:block">
          <div className="grid gap-1 text-sm">
            <Link
              href="/"
              className="flex items-center gap-3 rounded-xl px-3 py-2 text-muted hover:bg-paper hover:text-ink"
            >
              <ExternalLink size={16} strokeWidth={1.8} aria-hidden /> Website
            </Link>
            <form action={signOutAction}>
              <button className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-muted hover:bg-paper hover:text-ink">
                <LogOut size={16} strokeWidth={1.8} aria-hidden /> Log out
              </button>
            </form>
          </div>
        </div>
      </aside>

      <div className="min-w-0">
        <header className="hidden items-center justify-between gap-4 px-10 pt-6 lg:flex">
          {scheduling ? (
            <form action="/panel/konsultasi" className="relative w-full max-w-sm">
              <input type="hidden" name="f" value="semua" />
              <Search
                size={16}
                strokeWidth={1.8}
                className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-muted"
                aria-hidden
              />
              <input
                name="q"
                placeholder="Cari client, kode, atau nomor WA"
                aria-label="Cari konsultasi"
                className="w-full rounded-xl border border-line bg-surface py-2.5 pr-3 pl-10 text-sm placeholder:text-muted/80 focus:border-accent focus:ring-2 focus:ring-accent/15 focus:outline-none"
              />
            </form>
          ) : (
            <span />
          )}
          <Link
            href="/panel/profil"
            className="flex items-center gap-3 rounded-xl px-2 py-1 hover:bg-surface"
          >
            <span className="text-right leading-tight">
              <span className="block text-sm font-semibold text-ink">{user.name}</span>
              <span className="text-xs text-muted">{ROLE_LABEL[user.role]}</span>
            </span>
            <Avatar user={user} />
          </Link>
        </header>
        <main className="min-w-0 px-4 py-6 sm:px-6 lg:px-10 lg:py-8">{children}</main>
      </div>
    </div>
  );
}
