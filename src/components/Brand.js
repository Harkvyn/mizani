import Link from "next/link";
import { Scale } from "lucide-react";

export function Brand({ href = "/", sub = "Klinik Hukum" }) {
  return (
    <Link href={href} className="inline-flex items-center gap-2.5">
      <span className="grid h-9 w-9 place-items-center rounded-xl bg-accent text-on-ink">
        <Scale size={18} strokeWidth={1.8} aria-hidden />
      </span>
      <span className="leading-tight">
        <span className="block text-lg font-bold tracking-tight text-ink">MIZANI</span>
        {sub && <span className="hidden text-[11px] text-muted sm:block">{sub}</span>}
      </span>
    </Link>
  );
}
