"use server";

import { intakeSchema } from "@/lib/validation/intake";
import { prisma } from "@/lib/db";
import { getUser } from "@/lib/session";
import { createConsultation } from "@/lib/scheduler";
import { hit } from "@/lib/rate-limit";

export async function submitConsultation(data) {
  const user = await getUser();
  if (!user) return { error: "Silakan masuk dengan Google terlebih dahulu." };
  if (!hit(`intake:${user.id}`, 5, 60 * 60_000)) {
    return {
      error:
        "Anda sudah mengirim beberapa pengajuan dalam satu jam terakhir. Hubungi WhatsApp Official jika mendesak.",
    };
  }

  const parsed = intakeSchema.safeParse(data);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const input = parsed.data;

  await prisma.user.update({
    where: { id: user.id },
    data: {
      name: user.name || input.contactName,
      phone: input.contactPhone,
      city: input.contactCity,
    },
  });

  try {
    const c = await createConsultation(input, user.id);
    return { code: c.code };
  } catch (err) {
    console.error("[intake]", err);
    return { error: "Pengajuan gagal diproses. Silakan coba lagi atau hubungi WhatsApp Official." };
  }
}
