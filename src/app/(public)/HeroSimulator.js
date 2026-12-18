"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { CalendarCheck, Users, ArrowRight, Siren } from "lucide-react";
import { previewSlotAction } from "@/app/actions/public";

// situations: [{ areaId, label }]
export function HeroSimulator({ situations, whatsappUrl }) {
  const [areaId, setAreaId] = useState(situations[0].areaId);
  const [urgency, setUrgency] = useState("NORMAL");
  const [result, setResult] = useState(null);
  const [failed, setFailed] = useState(false);
  const [pending, start] = useTransition();

  useEffect(() => {
    let cancelled = false;
    start(async () => {
      try {
        const r = await previewSlotAction({ areaId, urgency });
        if (!cancelled) {
          setResult(r);
          setFailed(Boolean(r?.error));
        }
      } catch {
        if (!cancelled) setFailed(true);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [areaId, urgency]);

  const href = `/konsultasi?bidang=${areaId}${urgency === "MENDESAK" ? "&urgensi=MENDESAK" : ""}`;

  return (
    <div
      className="panel motion-rise p-5 shadow-[0_24px_60px_-28px_rgb(24_35_31/0.35)] sm:p-6"
      style={{ "--d": "180ms" }}
    >
      <p className="text-xs font-semibold text-accent">Cek jadwal tercepat</p>
      <h2 className="mt-1 text-lg font-bold">Situasi apa yang sedang Anda hadapi?</h2>

      <fieldset className="mt-4">
        <legend className="sr-only">Situasi</legend>
        <div className="flex flex-wrap gap-2">
          {situations.map((s) => {
            const active = s.areaId === areaId;
            return (
              <button
                key={s.areaId}
                type="button"
                aria-pressed={active}
                onClick={() => setAreaId(s.areaId)}
                className={`rounded-full border px-3 py-1.5 text-left text-xs transition-all duration-200 ${
                  active
                    ? "border-accent bg-accent text-on-ink"
                    : "border-line-strong bg-surface text-ink hover:-translate-y-0.5 hover:border-accent"
                }`}
              >
                {s.label}
              </button>
            );
          })}
        </div>
      </fieldset>

      <div
        className="mt-4 inline-grid grid-cols-2 rounded-full border border-line bg-paper p-1 text-xs font-medium"
        role="group"
        aria-label="Tingkat urgensi"
      >
        {[
          ["NORMAL", "Normal"],
          ["MENDESAK", "Mendesak"],
        ].map(([v, l]) => (
          <button
            key={v}
            type="button"
            aria-pressed={urgency === v}
            onClick={() => setUrgency(v)}
            className={`rounded-full px-4 py-1.5 transition-colors ${
              urgency === v
                ? v === "MENDESAK"
                  ? "bg-urgent text-on-ink"
                  : "bg-surface text-ink shadow-sm"
                : "text-muted hover:text-ink"
            }`}
          >
            {l}
          </button>
        ))}
      </div>

      <div className="mt-5 min-h-[8.5rem] rounded-2xl bg-paper p-4" aria-live="polite">
        {pending && !result ? (
          <div className="space-y-3">
            <div className="skeleton h-3 w-24" />
            <div className="skeleton h-5 w-56" />
            <div className="skeleton h-3 w-40" />
          </div>
        ) : failed ? (
          <p className="text-sm text-muted">
            Jadwal belum bisa ditampilkan.{" "}
            <a href={whatsappUrl} className="font-medium text-ink underline underline-offset-4">
              Hubungi WhatsApp
            </a>
          </p>
        ) : result ? (
          <div
            key={`${areaId}-${urgency}-${result.day}-${result.time}`}
            className={`motion-swap ${pending ? "opacity-60" : ""}`}
          >
            <p className="text-xs text-muted">Bidang yang sesuai</p>
            <p className="font-semibold">{result.areaName}</p>
            {result.emergencyDuty ? (
              <p className="mt-3 flex items-start gap-2 text-sm text-urgent">
                <Siren size={16} className="mt-0.5 shrink-0" aria-hidden />
                Di luar jam kerja, pengajuan pidana mendesak langsung diteruskan ke advokat piket.
              </p>
            ) : result.day ? (
              <p className="mt-3 flex items-start gap-2 text-sm">
                <CalendarCheck size={16} className="mt-0.5 shrink-0 text-accent" aria-hidden />
                <span>
                  Slot tercepat saat ini: <span className="font-semibold">{result.day}</span>,{" "}
                  <span className="whitespace-nowrap">
                    pukul <span className="num font-semibold">{result.time}</span>
                  </span>
                </span>
              </p>
            ) : (
              <p className="mt-3 text-sm text-muted">
                Tim akan mengatur jadwal Anda secara manual.
              </p>
            )}
            {result.lawyerCount > 0 && (
              <p className="mt-1 flex items-center gap-2 text-xs text-muted">
                <Users size={14} aria-hidden /> {result.lawyerCount} advokat menangani bidang ini
              </p>
            )}
          </div>
        ) : null}
      </div>

      <Link href={href} className="btn-primary group mt-5 w-full py-3">
        Ajukan dengan pilihan ini
        <ArrowRight
          size={16}
          className="transition-transform group-hover:translate-x-1"
          aria-hidden
        />
      </Link>
      <p className="mt-2 text-center text-xs text-muted">
        Slot bisa berubah sampai pengajuan Anda terkirim.
      </p>
    </div>
  );
}
