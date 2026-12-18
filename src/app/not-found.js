import Link from "next/link";
import { Brand } from "@/components/Brand";
import { OFFICE } from "@/lib/config";

export const metadata = { title: "Halaman tidak ditemukan" };

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-4 py-12">
      <Brand />
      <p className="num mt-10 text-sm font-semibold text-accent">404</p>
      <h1 className="mt-1 text-3xl font-bold">Halaman tidak ditemukan</h1>
      <p className="mt-2 text-muted">
        Tautan mungkin sudah tidak berlaku, atau Anda tidak memiliki akses ke halaman ini.
      </p>
      <div className="mt-8 flex flex-wrap gap-3">
        <Link href="/" className="btn-primary">
          Ke halaman depan
        </Link>
        <a href={OFFICE.whatsappUrl} className="btn-ghost">
          Hubungi WhatsApp
        </a>
      </div>
    </main>
  );
}
