import Link from "next/link";
import { Scale } from "lucide-react";
import { OFFICE, ENTITY_LABEL } from "@/lib/config";
import { PrintButton } from "./PrintButton";

const ENTITY_TAGLINE = {
  MIZANI: "Klinik Hukum",
  AMP: "Advokat & Konsultan Hukum",
  PAHAM: "Bantuan Hukum & Advokasi Publik",
};

// Kerangka dokumen cetak A4 dengan kop surat sesuai entitas perkara
export function Letter({ entity, title, number, date, backHref, children }) {
  return (
    <div className="min-h-dvh bg-paper py-8 print:bg-white print:py-0">
      <div className="no-print mx-auto mb-4 flex max-w-[210mm] flex-wrap items-center justify-between gap-3 px-4">
        <Link href={backHref} className="text-sm text-muted hover:text-ink">
          ← Kembali
        </Link>
        <PrintButton />
      </div>
      <article className="mx-auto max-w-[210mm] bg-white px-[16mm] py-[14mm] text-[13px] leading-relaxed text-ink shadow-[0_8px_30px_-12px_rgb(24_35_31/0.25)] print:max-w-none print:p-0 print:shadow-none">
        <header className="flex items-start justify-between gap-6 border-b-2 border-accent pb-4">
          <div className="flex items-center gap-3">
            <span className="grid h-11 w-11 place-items-center rounded-xl bg-accent text-white print:[print-color-adjust:exact]">
              <Scale size={22} strokeWidth={1.8} aria-hidden />
            </span>
            <div>
              <p className="text-lg leading-tight font-bold">{ENTITY_LABEL[entity]}</p>
              <p className="text-xs text-muted">{ENTITY_TAGLINE[entity]}</p>
            </div>
          </div>
          <div className="text-right text-[11px] leading-snug text-muted">
            <p className="max-w-[70mm]">{OFFICE.address}</p>
            <p>
              WA {OFFICE.whatsapp} · {OFFICE.email}
            </p>
          </div>
        </header>

        <div className="mt-6 flex items-end justify-between gap-4">
          <h1 className="text-xl font-bold tracking-wide uppercase">{title}</h1>
          <div className="text-right text-xs">
            {number && <p className="num font-semibold">{number}</p>}
            <p className="text-muted">{date}</p>
          </div>
        </div>
        <div className="mt-6">{children}</div>
      </article>
    </div>
  );
}

export function PartyBlock({ rows }) {
  return (
    <dl className="grid grid-cols-[9rem_1fr] gap-x-4 gap-y-1">
      {rows.map(([k, v]) => (
        <div key={k} className="contents">
          <dt className="text-muted">{k}</dt>
          <dd className="font-medium">{v}</dd>
        </div>
      ))}
    </dl>
  );
}
