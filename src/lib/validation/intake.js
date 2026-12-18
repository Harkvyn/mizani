import { z } from "zod";

export const intakeSchema = z.object({
  areaId: z.coerce.number().int().min(1).max(8),
  urgency: z.enum(["NORMAL", "MENDESAK"]),
  docStatus: z.enum(["ADA", "BELUM", "TELAAH"]),
  summary: z.string().trim().min(20, "Ringkasan minimal 20 karakter").max(5000),
  contactName: z.string().trim().min(2, "Nama lengkap wajib diisi").max(120),
  contactPhone: z
    .string()
    .trim()
    .regex(/^(\+?62|0)8[0-9\s-]{7,14}$/, "Nomor WhatsApp tidak valid (contoh: 0812 3456 7890)"),
  contactCity: z.string().trim().min(2, "Kota/domisili wajib diisi").max(80),
  channel: z.enum(["WHATSAPP", "MEET", "TATAP_MUKA"]),
});
