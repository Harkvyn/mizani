"use client";

import { useEffect, useRef, useState } from "react";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
const rp = (n) => `${n < 0 ? "−" : ""}Rp${Math.abs(n).toLocaleString("id-ID")}`;
const short = (n) => {
  const a = Math.abs(n);
  const s =
    a >= 1e9
      ? `${(a / 1e9).toFixed(1)} M`
      : a >= 1e6
        ? `${(a / 1e6).toFixed(a >= 1e7 ? 0 : 1)} jt`
        : a >= 1e3
          ? `${Math.round(a / 1e3)} rb`
          : `${a}`;
  return `${n < 0 ? "−" : ""}${s}`;
};

// rows: [{ key: "YYYY-MM", profit, income, expense }] (angka biasa)
export function ProfitChart({ rows }) {
  const [hover, setHover] = useState(null);
  const boxRef = useRef(null);
  const [W, setW] = useState(720);
  // Ukur lebar asli supaya teks sumbu tetap 11px, tidak ikut mengecil di HP
  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(Math.max(280, Math.round(e.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const H = W < 480 ? 200 : 240;
  const pad = { t: 16, r: 8, b: 28, l: W < 480 ? 44 : 56 };
  const max = Math.max(0, ...rows.map((r) => r.profit));
  const min = Math.min(0, ...rows.map((r) => r.profit));
  const span = max - min || 1;
  const y = (v) => pad.t + ((max - v) / span) * (H - pad.t - pad.b);
  const band = (W - pad.l - pad.r) / rows.length;
  const barW = Math.max(6, Math.min(36, band - 8));
  // Garis bantu di nol, nilai tertinggi, dan nilai terendah (bukan titik tengah yang angkanya acak)
  const ticks = [max, 0, min].filter((v, i, a) => a.indexOf(v) === i);
  const active = hover != null ? rows[hover] : null;

  return (
    <figure className="panel p-4">
      <figcaption className="mb-2 text-sm font-medium">Profit bersih per bulan</figcaption>
      <div className="relative" ref={boxRef}>
        <svg
          viewBox={`0 0 ${W} ${H}`}
          width={W}
          height={H}
          className="block max-w-full"
          role="img"
          aria-label="Grafik batang profit bersih per bulan. Rincian ada di tabel di bawah."
        >
          {ticks.map((t) => (
            <g key={t}>
              <line
                x1={pad.l}
                x2={W - pad.r}
                y1={y(t)}
                y2={y(t)}
                stroke="var(--line)"
                strokeWidth="1"
              />
              <text
                x={pad.l - 8}
                y={y(t)}
                dy="0.32em"
                textAnchor="end"
                fontSize="11"
                fill="var(--muted)"
                className="num"
              >
                {short(Math.round(t))}
              </text>
            </g>
          ))}
          <line
            x1={pad.l}
            x2={W - pad.r}
            y1={y(0)}
            y2={y(0)}
            stroke="var(--line-strong)"
            strokeWidth="1"
          />
          {rows.map((r, i) => {
            const cx = pad.l + band * i + band / 2;
            const top = Math.min(y(r.profit), y(0));
            const h = Math.max(Math.abs(y(r.profit) - y(0)), r.profit === 0 ? 0 : 2);
            const [yy, mm] = r.key.split("-");
            return (
              <g key={r.key}>
                <rect
                  x={cx - barW / 2}
                  y={top}
                  width={barW}
                  height={h}
                  rx="4"
                  fill={r.profit < 0 ? "var(--chart-neg)" : "var(--chart-pos)"}
                  opacity={hover == null || hover === i ? 1 : 0.45}
                />
                <rect
                  x={pad.l + band * i}
                  y={pad.t}
                  width={band}
                  height={H - pad.t - pad.b}
                  fill="transparent"
                  tabIndex={0}
                  aria-label={`${MONTHS[Number(mm) - 1]} ${yy}: ${rp(r.profit)}`}
                  onMouseEnter={() => setHover(i)}
                  onMouseLeave={() => setHover(null)}
                  onFocus={() => setHover(i)}
                  onBlur={() => setHover(null)}
                  style={{ outline: "none" }}
                />
                <text x={cx} y={H - 10} textAnchor="middle" fontSize="11" fill="var(--muted)">
                  {MONTHS[Number(mm) - 1]}
                  {W >= 480 && mm === "01" ? ` ${yy.slice(2)}` : ""}
                </text>
              </g>
            );
          })}
        </svg>
        {active && (
          <div
            className="pointer-events-none absolute top-2 rounded-md border border-line bg-surface px-3 py-2 text-xs shadow-sm"
            style={{
              left: `clamp(0px, calc(${((pad.l + band * hover + band / 2) / W) * 100}% - 80px), calc(100% - 170px))`,
            }}
          >
            <p className="font-medium">
              {MONTHS[Number(active.key.slice(5)) - 1]} {active.key.slice(0, 4)}
            </p>
            <p className="num mt-1 text-muted">Pemasukan {rp(active.income)}</p>
            <p className="num text-muted">Pengeluaran {rp(active.expense)}</p>
            <p className="num mt-1 font-medium text-ink">Profit {rp(active.profit)}</p>
          </div>
        )}
      </div>
      <p className="mt-2 text-xs text-muted">
        Batang di bawah garis nol berarti pengeluaran melebihi pemasukan bulan itu.
      </p>
    </figure>
  );
}
