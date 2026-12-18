"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  History,
  LayoutDashboard,
  CalendarDays,
  MessagesSquare,
  Briefcase,
  Wallet,
  Users,
  Settings,
  UserRound,
} from "lucide-react";

const ICONS = {
  history: History,
  dashboard: LayoutDashboard,
  schedule: CalendarDays,
  consultations: MessagesSquare,
  cases: Briefcase,
  finance: Wallet,
  users: Users,
  settings: Settings,
  profile: UserRound,
};

export function PanelNav({ items }) {
  const path = usePathname();
  const activeRef = useRef(null);

  // Di HP menu digeser ke samping; pastikan menu aktif selalu terlihat
  useEffect(() => {
    activeRef.current?.scrollIntoView({ block: "nearest", inline: "center" });
  }, [path]);

  return (
    <nav
      aria-label="Panel navigation"
      className="flex gap-1 overflow-x-auto [mask-image:linear-gradient(to_right,black_85%,transparent)] [scrollbar-width:none] lg:flex-col lg:overflow-visible lg:[mask-image:none]"
    >
      {items.map((it) => {
        const active = it.href === "/panel" ? path === "/panel" : path.startsWith(it.href);
        const Icon = ICONS[it.icon];
        return (
          <Link
            key={it.href}
            href={it.href}
            ref={active ? activeRef : undefined}
            aria-current={active ? "page" : undefined}
            className={`flex shrink-0 items-center gap-3 rounded-xl px-3 py-2.5 text-sm whitespace-nowrap transition-colors ${
              active
                ? "bg-accent font-semibold text-on-ink"
                : "text-muted hover:bg-paper hover:text-ink"
            }`}
          >
            {Icon && <Icon size={18} strokeWidth={1.8} aria-hidden />}
            <span className="flex-1">{it.label}</span>
            {it.badge > 0 && (
              <span
                className={`num rounded-full px-1.5 text-xs font-semibold ${
                  active ? "bg-on-ink/20 text-on-ink" : "bg-warn-soft text-warn"
                }`}
              >
                {it.badge}
              </span>
            )}
          </Link>
        );
      })}
      <span aria-hidden className="w-6 shrink-0 lg:hidden" />
    </nav>
  );
}
