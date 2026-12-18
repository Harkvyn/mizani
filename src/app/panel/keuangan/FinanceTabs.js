"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  ["/panel/keuangan", "Invoices"],
  ["/panel/keuangan/pengeluaran", "Expenses"],
  ["/panel/keuangan/laporan", "Profit report"],
];

export function FinanceTabs() {
  const path = usePathname();
  return (
    <nav className="flex gap-1 overflow-x-auto border-b border-line" aria-label="Bagian keuangan">
      {TABS.map(([href, label]) => {
        const active = href === "/panel/keuangan" ? path === href : path.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={`-mb-px border-b-2 px-3 py-2.5 text-sm whitespace-nowrap ${
              active
                ? "border-accent font-medium text-ink"
                : "border-transparent text-muted hover:text-ink"
            }`}
          >
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
