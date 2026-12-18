import { z } from "zod";

export const caseSchema = z.object({
  title: z.string().trim().min(3, "Judul minimal 3 karakter").max(200),
  description: z.string().trim().max(5000).optional(),
  entity: z.enum(["PAHAM", "MIZANI", "AMP"]),
  type: z.enum(["BERBAYAR", "PRO_BONO"]),
  leadLawyerId: z.string().min(1, "Pilih advokat utama"),
  areaId: z.coerce.number().int().min(1).max(8),
  clientId: z.string().min(1, "Pilih client"),
});
