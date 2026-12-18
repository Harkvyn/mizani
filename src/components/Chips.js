import { CONSULT_STATUS_LABEL, URGENCY_LABEL } from "@/lib/config";

const TONES = {
  neutral: "border-line-strong bg-surface text-muted",
  accent: "border-accent/30 bg-accent-soft text-accent",
  urgent: "border-urgent/35 bg-urgent-soft text-urgent",
  warn: "border-warn/35 bg-warn-soft text-warn",
  ok: "border-ok/35 bg-ok-soft text-ok",
};

export function Chip({ tone = "neutral", children }) {
  return <span className={`chip ${TONES[tone]}`}>{children}</span>;
}

export function UrgencyChip({ urgency }) {
  return <Chip tone={urgency === "MENDESAK" ? "urgent" : "neutral"}>{URGENCY_LABEL[urgency]}</Chip>;
}

const STATUS_TONE = {
  BARU: "warn",
  TERJADWAL: "accent",
  SELESAI: "ok",
  BATAL: "neutral",
  TIDAK_HADIR: "neutral",
};

export function ConsultStatusChip({ status }) {
  return <Chip tone={STATUS_TONE[status]}>{CONSULT_STATUS_LABEL[status]}</Chip>;
}
