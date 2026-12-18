import { IntakeForm } from "./IntakeForm";
import { getUser } from "@/lib/session";
import { PRACTICE_AREAS, AREA_HINTS } from "@/lib/config";

export const metadata = { title: "Ajukan konsultasi" };

export default async function KonsultasiPage({ searchParams }) {
  const sp = await searchParams;
  const user = await getUser();
  const areas = PRACTICE_AREAS.map((a) => ({ ...a, hint: AREA_HINTS[a.slug] }));
  return (
    <div className="mx-auto max-w-2xl px-4 py-10 sm:px-6 sm:py-14">
      <IntakeForm
        areas={areas}
        initialArea={Number(sp.bidang) || null}
        initialUrgency={sp.urgensi === "MENDESAK" ? "MENDESAK" : "NORMAL"}
        resume={sp.lanjut === "1"}
        user={
          user
            ? {
                name: user.name || "",
                email: user.email || "",
                phone: user.phone || "",
                city: user.city || "",
              }
            : null
        }
      />
    </div>
  );
}
