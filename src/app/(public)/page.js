import Link from "next/link";
import Image from "next/image";
import {
  ArrowRight,
  MessageCircle,
  Video,
  Building2,
  ShieldCheck,
  MapPin,
  Clock,
} from "lucide-react";
import { CHANNEL_LABEL, OFFICE, PRACTICE_AREAS, AREA_HINTS } from "@/lib/config";
import { Reveal } from "@/components/Reveal";
import { HeroSimulator } from "./HeroSimulator";

const STEPS = [
  ["Pilih bidang", "Tentukan ranah masalah hukum Anda. Ragu? Pilih Konsultasi Umum."],
  ["Ceritakan kasusnya", "Tingkat urgensi, kesiapan dokumen, dan ringkasan singkat."],
  ["Isi identitas", "Masuk dengan akun Google, lalu lengkapi nomor WhatsApp dan domisili."],
  ["Pilih cara bertemu", "WhatsApp, Google Meet, atau tatap muka di kantor Malang."],
];

const CHANNELS = [
  ["WHATSAPP", MessageCircle, "Responsif dan fleksibel, langsung dengan tim MIZANI."],
  ["MEET", Video, "Sesi tatap layar terjadwal dengan advokat MIZANI."],
  ["TATAP_MUKA", Building2, "Pertemuan langsung di kantor Malang sesuai jadwal."],
];

const SITUATIONS = [
  [1, "Kontrak atau utang usaha"],
  [2, "Kepatuhan perusahaan"],
  [3, "Warisan atau perceraian"],
  [4, "Panggilan polisi"],
  [5, "Sengketa tanah"],
  [6, "PHK atau pesangon"],
  [7, "Butuh bantuan pro bono"],
  [8, "Belum yakin"],
].map(([areaId, label]) => ({ areaId, label }));

export default function Home() {
  return (
    <>
      <section className="relative isolate overflow-hidden">
        <Image
          src="/images/hero-bg.webp"
          alt=""
          fill
          priority
          sizes="100vw"
          className="hero-zoom -z-20 object-cover object-center"
        />
        {/* Lapisan gelap supaya teks putih tetap terbaca di atas foto */}
        <div
          aria-hidden
          className="absolute inset-0 -z-10 bg-[linear-gradient(100deg,rgb(16_38_31/0.94)_0%,rgb(16_38_31/0.86)_45%,rgb(16_38_31/0.55)_100%)]"
        />
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 pt-14 pb-16 sm:px-6 lg:grid-cols-[1.1fr_1fr] lg:gap-14 lg:pt-24 lg:pb-28">
          <div>
            <h1 className="motion-rise max-w-xl text-4xl leading-[1.08] font-bold text-white sm:text-6xl">
              Law with integrity, <span className="text-[#a8d5bd]">for humanity.</span>
            </h1>
            <p
              className="motion-rise mt-5 max-w-lg text-lg text-white/80"
              style={{ "--d": "80ms" }}
            >
              Ajukan konsultasi hukum dalam beberapa menit. Jadwal Anda langsung dibuat dan advokat
              yang menangani bidang tersebut segera menerima kasus Anda.
            </p>
            <div className="motion-rise mt-8 flex flex-wrap gap-3" style={{ "--d": "140ms" }}>
              <Link
                href="/konsultasi"
                className="btn group bg-white px-5 py-3 text-base text-accent hover:bg-accent-soft"
              >
                Ajukan konsultasi
                <ArrowRight
                  size={18}
                  className="transition-transform group-hover:translate-x-1"
                  aria-hidden
                />
              </Link>
              <a
                href={OFFICE.whatsappUrl}
                className="btn border border-white/35 px-5 py-3 text-base text-white hover:bg-white/10"
              >
                WhatsApp {OFFICE.whatsapp}
              </a>
            </div>
            <p
              className="motion-rise mt-6 flex items-center gap-2 text-sm text-white/75"
              style={{ "--d": "200ms" }}
            >
              <ShieldCheck size={16} className="text-[#a8d5bd]" aria-hidden />
              Sesi intake dan penelaahan awal tanpa biaya tersembunyi.
            </p>
          </div>
          <HeroSimulator situations={SITUATIONS} whatsappUrl={OFFICE.whatsappUrl} />
        </div>
      </section>

      <section className="border-y border-line bg-surface">
        <div className="mx-auto grid max-w-6xl gap-10 px-4 py-16 sm:px-6 lg:grid-cols-[1fr_1.8fr]">
          <Reveal>
            <h2 className="text-2xl font-bold">Cara pengajuan</h2>
            <p className="mt-2 text-muted">
              Jadwal mengikuti jam kerja Senin–Jumat, 09.00–17.00 WIB. Perkara mendesak
              diprioritaskan ke slot tercepat.
            </p>
          </Reveal>
          <Reveal as="ol" className="relative grid gap-8 sm:grid-cols-4 sm:gap-5">
            {/* Garis alur yang terisi dari kiri saat bagian ini terlihat */}
            <span
              aria-hidden
              className="absolute top-5 right-[12%] left-[12%] hidden h-px bg-line sm:block"
            />
            <span
              aria-hidden
              className="absolute top-5 left-[12%] hidden h-px w-[76%] origin-left scale-x-0 bg-accent transition-transform duration-[1400ms] ease-out group-data-[reveal=shown]:scale-x-100 sm:block"
            />
            {STEPS.map(([title, text], i) => (
              <li key={title} className="relative flex gap-4 sm:block">
                <span
                  className="num relative z-10 grid h-10 w-10 shrink-0 place-items-center rounded-full border border-line-strong bg-surface text-sm font-semibold text-muted transition-colors duration-500 group-data-[reveal=shown]:border-accent group-data-[reveal=shown]:bg-accent group-data-[reveal=shown]:text-on-ink sm:mx-auto"
                  style={{ transitionDelay: `${200 + i * 300}ms` }}
                >
                  {i + 1}
                </span>
                <span className="sm:mt-4 sm:block sm:text-center">
                  <span className="block font-semibold">{title}</span>
                  <span className="mt-1 block text-sm text-muted">{text}</span>
                </span>
              </li>
            ))}
          </Reveal>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <Reveal className="flex flex-wrap items-end justify-between gap-4">
          <h2 className="text-2xl font-bold">Bidang yang kami tangani</h2>
          <p className="text-sm text-muted">Pilih bidang untuk langsung mulai pengajuan.</p>
        </Reveal>
        <ul className="mt-6 grid gap-3 sm:grid-cols-2">
          {PRACTICE_AREAS.map((a, i) => (
            <Reveal as="li" key={a.id} delay={(i % 2) * 80}>
              <Link
                href={`/konsultasi?bidang=${a.id}`}
                className="group/area flex items-center justify-between gap-4 rounded-2xl border border-line bg-surface px-5 py-4 transition-all duration-200 hover:-translate-y-0.5 hover:border-accent/40 hover:shadow-[0_12px_30px_-20px_rgb(24_35_31/0.45)]"
              >
                <span>
                  <span className="block font-semibold">{a.name}</span>
                  <span className="mt-0.5 block text-sm text-muted">{AREA_HINTS[a.slug]}</span>
                </span>
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-paper text-muted transition-colors group-hover/area:bg-accent group-hover/area:text-on-ink">
                  <ArrowRight
                    size={16}
                    className="transition-transform group-hover/area:translate-x-0.5"
                    aria-hidden
                  />
                </span>
              </Link>
            </Reveal>
          ))}
        </ul>
      </section>

      <section className="mx-auto max-w-6xl px-4 pb-20 sm:px-6">
        <Reveal>
          <h2 className="text-2xl font-bold">Pilihan pertemuan</h2>
        </Reveal>
        <div className="mt-6 grid gap-4 md:grid-cols-3">
          {CHANNELS.map(([key, Icon, note], i) => (
            <Reveal
              key={key}
              delay={i * 100}
              className="panel p-6 transition-colors hover:border-accent/40"
            >
              <span className="grid h-11 w-11 place-items-center rounded-xl bg-accent-soft text-accent">
                <Icon size={20} strokeWidth={1.8} aria-hidden />
              </span>
              <p className="mt-4 font-semibold">{CHANNEL_LABEL[key]}</p>
              <p className="mt-1 text-sm text-muted">{note}</p>
            </Reveal>
          ))}
        </div>
      </section>

      <section className="border-t border-line bg-surface">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-16 sm:px-6 md:grid-cols-[0.9fr_1.1fr] lg:gap-16">
          <Reveal className="relative aspect-[4/5] overflow-hidden rounded-3xl">
            <Image
              src="/images/kantor.webp"
              alt="Lobi Klinik Hukum MIZANI dengan logo di dinding marmer"
              fill
              sizes="(min-width: 768px) 40vw, 100vw"
              className="object-cover transition-transform duration-700 group-data-[reveal=shown]:scale-100 scale-105"
            />
          </Reveal>
          <Reveal delay={120}>
            <h2 className="text-2xl font-bold sm:text-3xl">Kunjungi kantor kami di Malang</h2>
            <p className="mt-3 max-w-md text-muted">
              Pilih “Tatap muka di kantor” saat mengajukan konsultasi, dan advokat kami akan menemui
              Anda sesuai jadwal.
            </p>
            <ul className="mt-6 space-y-4 text-sm">
              <li className="flex gap-3">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent">
                  <MapPin size={18} strokeWidth={1.8} aria-hidden />
                </span>
                <span className="pt-1.5">{OFFICE.address}</span>
              </li>
              <li className="flex gap-3">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent">
                  <Clock size={18} strokeWidth={1.8} aria-hidden />
                </span>
                <span className="pt-1.5">
                  Senin–Jumat, 09.00–17.00 WIB · Layanan darurat pidana 24 jam
                </span>
              </li>
            </ul>
            <div className="mt-8 flex flex-wrap gap-3">
              <a href={OFFICE.mapsUrl} target="_blank" rel="noreferrer" className="btn-primary">
                Petunjuk arah
              </a>
              <Link href="/konsultasi" className="btn-ghost">
                Jadwalkan tatap muka
              </Link>
            </div>
            <p className="mt-8 flex items-start gap-2 border-t border-line pt-6 text-xs text-muted">
              <ShieldCheck size={14} className="mt-0.5 shrink-0 text-accent" aria-hidden />
              Data dan kronologi yang Anda kirimkan dijaga kerahasiaannya berdasarkan Pasal 19 UU
              No. 18 Tahun 2003 tentang Advokat.
            </p>
          </Reveal>
        </div>
      </section>
    </>
  );
}
