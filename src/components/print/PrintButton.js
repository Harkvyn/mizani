"use client";

import { Printer } from "lucide-react";

export function PrintButton() {
  return (
    <button type="button" onClick={() => window.print()} className="btn-primary">
      <Printer size={16} aria-hidden /> Cetak / simpan PDF
    </button>
  );
}
