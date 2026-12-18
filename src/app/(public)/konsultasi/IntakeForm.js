"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { submitConsultation } from "@/app/actions/intake";
import { OFFICE } from "@/lib/config";

const DRAFT_KEY = "mizani-intake-draft";
const STEPS = ["Bidang", "Deskripsi", "Identitas", "Metode"];

const URGENCY = [
  { value: "NORMAL", label: "Normal", note: "Dijadwalkan dalam 1–2 hari kerja" },
  { value: "MENDESAK", label: "Mendesak", note: "Ada panggilan resmi atau tenggat waktu segera" },
];
const DOCS = [
  { value: "ADA", label: "Sudah ada dokumen" },
  { value: "BELUM", label: "Belum ada dokumen" },
  { value: "TELAAH", label: "Perlu ditelaah" },
];
const CHANNELS = [
  {
    value: "WHATSAPP",
    label: "WhatsApp Official",
    note: "Responsif & fleksibel langsung dengan tim MIZANI",
  },
  {
    value: "MEET",
    label: "Online Meeting (Google Meet)",
    note: "Sesi tatap layar terjadwal dengan advokat MIZANI",
  },
  {
    value: "TATAP_MUKA",
    label: "Tatap Muka di Kantor MIZANI",
    note: "Pertemuan langsung di kantor Malang, sesuai jadwal",
  },
];

function readDraft() {
  try {
    return JSON.parse(sessionStorage.getItem(DRAFT_KEY) || "null");
  } catch {
    return null;
  }
}
function writeDraft(v) {
  try {
    sessionStorage.setItem(DRAFT_KEY, JSON.stringify(v));
  } catch {}
}
function clearDraft() {
  try {
    sessionStorage.removeItem(DRAFT_KEY);
  } catch {}
}

function Choice({ name, option, checked, onChange }) {
  return (
    <label
      className={`flex cursor-pointer gap-3 rounded-md border px-4 py-3 transition-colors ${
        checked ? "border-accent bg-accent-soft" : "border-line bg-surface hover:border-line-strong"
      }`}
    >
      <input
        type="radio"
        name={name}
        value={option.value}
        checked={checked}
        onChange={() => onChange(option.value)}
        className="mt-1 accent-[var(--accent)]"
      />
      <span>
        <span className="block text-sm font-medium text-ink">{option.label}</span>
        {option.note && <span className="mt-0.5 block text-sm text-muted">{option.note}</span>}
      </span>
    </label>
  );
}

export function IntakeForm({ areas, initialArea, initialUrgency = "NORMAL", resume, user }) {
  const router = useRouter();
  // Datang dari simulator halaman depan: bidang sudah dipilih, langsung ke deskripsi
  const [step, setStep] = useState(initialArea ? 1 : 0);
  const [error, setError] = useState(null);
  const [pending, startTransition] = useTransition();
  const headingRef = useRef(null);
  const [form, setForm] = useState({
    areaId: initialArea || null,
    urgency: initialUrgency,
    docStatus: null,
    summary: "",
    contactName: user?.name || "",
    contactPhone: user?.phone || "",
    contactCity: user?.city || "",
    channel: null,
  });

  useEffect(() => {
    if (!resume) return;
    const draft = readDraft();
    if (draft) {
      setForm((f) => ({
        ...draft.form,
        contactName: draft.form.contactName || f.contactName,
        contactPhone: draft.form.contactPhone || f.contactPhone,
        contactCity: draft.form.contactCity || f.contactCity,
      }));
      setStep(2);
    }
  }, [resume]);

  useEffect(() => {
    headingRef.current?.focus();
  }, [step]);

  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v }));

  function validate(s) {
    if (s === 0 && !form.areaId) return "Pilih bidang permasalahan.";
    if (s === 1) {
      if (!form.docStatus) return "Pilih ketersediaan dokumen pendukung.";
      if (form.summary.trim().length < 20) return "Ringkasan kasus minimal 20 karakter.";
    }
    if (s === 2) {
      if (!user) return "Masuk dengan Google untuk melanjutkan.";
      if (form.contactName.trim().length < 2) return "Nama lengkap wajib diisi.";
      if (!/^(\+?62|0)8[0-9\s-]{7,14}$/.test(form.contactPhone.trim()))
        return "Nomor WhatsApp tidak valid.";
      if (form.contactCity.trim().length < 2) return "Kota/domisili wajib diisi.";
    }
    if (s === 3 && !form.channel) return "Pilih metode konsultasi.";
    return null;
  }

  function next() {
    const err = validate(step);
    setError(err);
    if (!err) setStep((s) => s + 1);
  }

  function signInToContinue() {
    writeDraft({ form });
    window.location.href = `/masuk?callbackUrl=${encodeURIComponent("/konsultasi?lanjut=1")}`;
  }

  function submit() {
    const err = validate(3);
    setError(err);
    if (err) return;
    startTransition(async () => {
      const res = await submitConsultation(form);
      if (res?.error) {
        setError(res.error);
        return;
      }
      clearDraft();
      router.push(`/konsultasi/terkirim/${res.code}`);
    });
  }

  const area = areas.find((a) => a.id === form.areaId);

  return (
    <div>
      <ol className="mb-8 grid grid-cols-4 gap-2" aria-label="Langkah pengajuan">
        {STEPS.map((label, i) => (
          <li key={label} aria-current={i === step ? "step" : undefined}>
            <div className={`h-1 rounded-full ${i <= step ? "bg-accent" : "bg-line"}`} />
            <p className={`mt-2 text-xs ${i === step ? "font-medium text-ink" : "text-muted"}`}>
              {label}
            </p>
          </li>
        ))}
      </ol>

      {step === 0 && (
        <section>
          <h1 ref={headingRef} tabIndex={-1} className="text-3xl font-semibold outline-none">
            Bidang permasalahan
          </h1>
          <p className="mt-2 text-muted">
            Pilih yang paling mendekati. Advokat yang menangani bidang ini akan ditugaskan.
          </p>
          <fieldset className="mt-6 grid gap-2">
            <legend className="sr-only">Bidang permasalahan</legend>
            {areas.map((a) => (
              <Choice
                key={a.id}
                name="area"
                option={{ value: a.id, label: a.name, note: a.hint }}
                checked={form.areaId === a.id}
                onChange={set("areaId")}
              />
            ))}
          </fieldset>
        </section>
      )}

      {step === 1 && (
        <section>
          <h1 ref={headingRef} tabIndex={-1} className="text-3xl font-semibold outline-none">
            Deskripsi masalah
          </h1>
          <p className="mt-2 text-muted">{area?.name}</p>
          <fieldset className="mt-6">
            <legend className="label">Tingkat urgensi</legend>
            <div className="grid gap-2 sm:grid-cols-2">
              {URGENCY.map((o) => (
                <Choice
                  key={o.value}
                  name="urgency"
                  option={o}
                  checked={form.urgency === o.value}
                  onChange={set("urgency")}
                />
              ))}
            </div>
          </fieldset>
          <fieldset className="mt-6">
            <legend className="label">Ketersediaan dokumen pendukung</legend>
            <div className="grid gap-2 sm:grid-cols-3">
              {DOCS.map((o) => (
                <Choice
                  key={o.value}
                  name="doc"
                  option={o}
                  checked={form.docStatus === o.value}
                  onChange={set("docStatus")}
                />
              ))}
            </div>
          </fieldset>
          <div className="mt-6">
            <label htmlFor="summary" className="label">
              Ringkasan kasus / pertanyaan hukum
            </label>
            <textarea
              id="summary"
              rows={7}
              className="input"
              value={form.summary}
              onChange={(e) => set("summary")(e.target.value)}
              placeholder="Ceritakan singkat kronologi, pihak yang terlibat, dan apa yang ingin Anda ketahui."
            />
            <p className="hint">
              Dijaga kerahasiaannya berdasarkan Pasal 19 UU No. 18 Tahun 2003 tentang Advokat.
            </p>
          </div>
        </section>
      )}

      {step === 2 && (
        <section>
          <h1 ref={headingRef} tabIndex={-1} className="text-3xl font-semibold outline-none">
            Identitas
          </h1>
          {!user ? (
            <div className="panel mt-6 p-5">
              <p className="text-sm text-ink">
                Masuk dengan akun Google agar Anda bisa memantau jadwal, mengunggah dokumen, dan
                menerima pengingat.
              </p>
              <p className="hint">
                Isian Anda sejauh ini tersimpan dan akan dilanjutkan setelah masuk.
              </p>
              <button type="button" onClick={signInToContinue} className="btn-primary mt-4">
                Masuk untuk melanjutkan
              </button>
            </div>
          ) : (
            <div className="mt-6 grid gap-5">
              <p className="text-sm text-muted">
                Masuk sebagai <span className="text-ink">{user.email}</span>
              </p>
              <div>
                <label htmlFor="name" className="label">
                  Nama lengkap
                </label>
                <input
                  id="name"
                  className="input"
                  autoComplete="name"
                  value={form.contactName}
                  onChange={(e) => set("contactName")(e.target.value)}
                />
              </div>
              <div>
                <label htmlFor="phone" className="label">
                  Nomor WhatsApp aktif
                </label>
                <input
                  id="phone"
                  className="input"
                  inputMode="tel"
                  autoComplete="tel"
                  placeholder="08xx xxxx xxxx"
                  value={form.contactPhone}
                  onChange={(e) => set("contactPhone")(e.target.value)}
                />
              </div>
              <div>
                <label htmlFor="city" className="label">
                  Kota / domisili
                </label>
                <input
                  id="city"
                  className="input"
                  autoComplete="address-level2"
                  value={form.contactCity}
                  onChange={(e) => set("contactCity")(e.target.value)}
                />
              </div>
            </div>
          )}
        </section>
      )}

      {step === 3 && (
        <section>
          <h1 ref={headingRef} tabIndex={-1} className="text-3xl font-semibold outline-none">
            Metode konsultasi
          </h1>
          <fieldset className="mt-6 grid gap-2">
            <legend className="sr-only">Metode konsultasi</legend>
            {CHANNELS.map((o) => (
              <Choice
                key={o.value}
                name="channel"
                option={o}
                checked={form.channel === o.value}
                onChange={set("channel")}
              />
            ))}
          </fieldset>
          {form.channel === "TATAP_MUKA" && <p className="hint mt-3">{OFFICE.address}</p>}
          <p className="mt-6 text-sm text-muted">
            Dengan mengirim pengajuan, Anda menyetujui pemrosesan data sesuai{" "}
            <a
              href="/kebijakan-privasi"
              target="_blank"
              className="text-ink underline underline-offset-4"
            >
              Kebijakan Privasi
            </a>
            .
          </p>
          <p className="mt-2 text-sm text-muted">
            Jadwal dibuat otomatis pada jam kerja Senin–Jumat, 09.00–17.00 WIB, dan bisa Anda ajukan
            ulang satu kali dari halaman akun.
          </p>
        </section>
      )}

      {error && (
        <p role="alert" className="mt-5 text-sm text-urgent">
          {error}
        </p>
      )}

      <div className="mt-8 flex items-center justify-between gap-3 border-t border-line pt-6">
        {step > 0 ? (
          <button
            type="button"
            className="btn-ghost"
            onClick={() => {
              setError(null);
              setStep((s) => s - 1);
            }}
          >
            Kembali
          </button>
        ) : (
          <span />
        )}
        {step < 3 ? (
          <button
            type="button"
            className="btn-primary"
            onClick={next}
            disabled={step === 2 && !user}
          >
            Lanjut
          </button>
        ) : (
          <button type="button" className="btn-accent" onClick={submit} disabled={pending}>
            {pending ? "Mengirim…" : "Kirim pengajuan"}
          </button>
        )}
      </div>
    </div>
  );
}
