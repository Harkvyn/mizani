"use client";

export default function Error({ reset }) {
  return (
    <main className="mx-auto flex min-h-[60dvh] max-w-md flex-col items-start justify-center px-4 py-12">
      <h1 className="text-2xl font-bold">Halaman gagal dimuat</h1>
      <p className="mt-2 text-sm text-muted">
        Koneksi ke server mungkin terputus sebentar. Data Anda aman; silakan muat ulang halaman ini.
      </p>
      <div className="mt-6 flex gap-2">
        <button onClick={() => reset()} className="btn-primary">
          Coba lagi
        </button>
        <button onClick={() => window.location.reload()} className="btn-ghost">
          Muat ulang
        </button>
      </div>
    </main>
  );
}
