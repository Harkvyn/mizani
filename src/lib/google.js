// Google Calendar & Meet lewat REST API langsung (tanpa paket googleapis yang sangat besar).
import crypto from "node:crypto";
import { prisma } from "@/lib/db";
import { OFFICE, CHANNEL_LABEL } from "@/lib/config";

const SCOPES = ["https://www.googleapis.com/auth/calendar.events", "openid", "email"];
const TOKEN_URL = "https://oauth2.googleapis.com/token";
const CAL_URL = "https://www.googleapis.com/calendar/v3/calendars/primary/events";

const redirectUri = () => `${process.env.AUTH_URL}/api/google/callback`;

export function googleConfigured() {
  return Boolean(process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET);
}

export function getConnectUrl(state) {
  const params = new URLSearchParams({
    client_id: process.env.AUTH_GOOGLE_ID,
    redirect_uri: redirectUri(),
    response_type: "code",
    scope: SCOPES.join(" "),
    access_type: "offline",
    prompt: "consent",
    state,
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${params}`;
}

async function tokenRequest(body) {
  const res = await fetch(TOKEN_URL, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: process.env.AUTH_GOOGLE_ID,
      client_secret: process.env.AUTH_GOOGLE_SECRET,
      ...body,
    }),
  });
  const data = await res.json();
  if (!res.ok)
    throw new Error(data.error_description || data.error || "Permintaan token Google gagal");
  return data;
}

async function saveSetting(key, value) {
  await prisma.setting.upsert({ where: { key }, update: { value }, create: { key, value } });
}

export async function saveConnection(code) {
  const tokens = await tokenRequest({
    code,
    grant_type: "authorization_code",
    redirect_uri: redirectUri(),
  });
  if (!tokens.refresh_token)
    throw new Error("Google tidak mengirim refresh token. Cabut akses lalu hubungkan ulang.");
  const info = await fetch("https://openidconnect.googleapis.com/v1/userinfo", {
    headers: { authorization: `Bearer ${tokens.access_token}` },
  }).then((r) => r.json());
  await saveSetting("google_refresh_token", tokens.refresh_token);
  await saveSetting("google_account_email", info.email || "");
  cachedToken = null;
}

export async function getConnectedEmail() {
  const s = await prisma.setting.findUnique({ where: { key: "google_account_email" } });
  return s?.value || null;
}

export async function disconnectGoogle() {
  await prisma.setting.deleteMany({
    where: { key: { in: ["google_refresh_token", "google_account_email"] } },
  });
  cachedToken = null;
}

let cachedToken = null;

async function accessToken() {
  if (!googleConfigured()) return null;
  if (cachedToken && cachedToken.expiresAt > Date.now() + 60_000) return cachedToken.value;
  const s = await prisma.setting.findUnique({ where: { key: "google_refresh_token" } });
  if (!s) return null;
  const t = await tokenRequest({ refresh_token: s.value, grant_type: "refresh_token" });
  cachedToken = { value: t.access_token, expiresAt: Date.now() + t.expires_in * 1000 };
  return cachedToken.value;
}

async function calendarFetch(path, { method = "GET", query = {}, body } = {}) {
  const token = await accessToken();
  if (!token) return null;
  const qs = new URLSearchParams(query).toString();
  const res = await fetch(`${CAL_URL}${path}${qs ? `?${qs}` : ""}`, {
    method,
    headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (res.status === 204) return {};
  const data = await res.json();
  if (!res.ok) throw new Error(data.error?.message || `Google Calendar ${res.status}`);
  return data;
}

function eventBody({ consultation, appointment, lawyer }) {
  const isMeet = consultation.channel === "MEET";
  return {
    summary: `[${consultation.code}] Konsultasi ${consultation.contactName}`,
    description: [
      `Bidang: ${consultation.area?.name ?? ""}`,
      `Metode: ${CHANNEL_LABEL[consultation.channel]}`,
      `Advokat: ${lawyer?.name ?? "-"}`,
      `Client: ${consultation.contactName} (${consultation.contactPhone})`,
    ].join("\n"),
    location: isMeet ? undefined : OFFICE.address,
    start: { dateTime: appointment.startAt.toISOString(), timeZone: "Asia/Jakarta" },
    end: { dateTime: appointment.endAt.toISOString(), timeZone: "Asia/Jakarta" },
    attendees: [lawyer?.email, consultation.client?.email]
      .filter(Boolean)
      .map((email) => ({ email })),
  };
}

// Semua fungsi kalender bersifat best-effort: gagal → dicatat, alur utama tetap jalan
export async function createCalendarEvent(ctx) {
  try {
    const body = eventBody(ctx);
    if (ctx.consultation.channel === "MEET") {
      body.conferenceData = {
        createRequest: {
          requestId: crypto.randomUUID(),
          conferenceSolutionKey: { type: "hangoutsMeet" },
        },
      };
    }
    const data = await calendarFetch("", {
      method: "POST",
      query: { conferenceDataVersion: "1", sendUpdates: "all" },
      body,
    });
    return data ? { eventId: data.id, meetLink: data.hangoutLink || null } : null;
  } catch (err) {
    console.error("[google] gagal membuat event:", err.message);
    return null;
  }
}

export async function updateCalendarEvent(eventId, ctx) {
  if (!eventId) return createCalendarEvent(ctx);
  try {
    const { start, end, attendees, description } = eventBody(ctx);
    const data = await calendarFetch(`/${encodeURIComponent(eventId)}`, {
      method: "PATCH",
      query: { sendUpdates: "all" },
      body: { start, end, attendees, description },
    });
    return data ? { eventId: data.id, meetLink: data.hangoutLink || null } : null;
  } catch (err) {
    console.error("[google] gagal memperbarui event:", err.message);
    return null;
  }
}

export async function deleteCalendarEvent(eventId) {
  if (!eventId) return;
  try {
    await calendarFetch(`/${encodeURIComponent(eventId)}`, {
      method: "DELETE",
      query: { sendUpdates: "all" },
    });
  } catch (err) {
    console.error("[google] gagal menghapus event:", err.message);
  }
}
