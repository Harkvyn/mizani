"use client";

import { useEffect, useRef, useState } from "react";

// Konten tampil normal saat render server. Setelah hydrate, hanya yang masih di bawah layar
// disembunyikan lalu dimunculkan saat discroll, jadi tidak ada kedipan untuk yang sudah terlihat.
export function Reveal({ as: Tag = "div", delay = 0, className = "", children, ...rest }) {
  const ref = useRef(null);
  const [state, setState] = useState(undefined);

  useEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (el.getBoundingClientRect().top < window.innerHeight * 0.92) {
      setState("shown");
      return;
    }
    setState("hidden");
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setState("shown");
          io.disconnect();
        }
      },
      { rootMargin: "0px 0px -10% 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <Tag
      ref={ref}
      data-reveal={state}
      style={{ "--d": `${delay}ms` }}
      className={`group ${className}`}
      {...rest}
    >
      {children}
    </Tag>
  );
}
