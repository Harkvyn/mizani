import { requireStaff } from "@/lib/session";
import { ROLE_LABEL } from "@/lib/config";
import { PageHeader } from "@/components/PageHeader";
import { TelegramConnect } from "@/components/TelegramConnect";
import { ActionForm, SubmitButton } from "@/components/ActionForm";
import { updateProfileAction } from "@/app/actions/admin";
import { signOutAction } from "@/app/actions/auth";

export const metadata = { title: "Profile" };

export default async function ProfilPage() {
  const user = await requireStaff();
  return (
    <div className="max-w-xl space-y-6">
      <PageHeader title="Profile" description={`${user.email} · ${ROLE_LABEL[user.role]}`} />
      <TelegramConnect user={user} />
      <ActionForm action={updateProfileAction} className="panel space-y-4 p-5">
        <div>
          <label htmlFor="name" className="label">
            Nama
          </label>
          <input id="name" name="name" defaultValue={user.name || ""} className="input" />
        </div>
        <div>
          <label htmlFor="phone" className="label">
            Nomor HP
          </label>
          <input
            id="phone"
            name="phone"
            defaultValue={user.phone || ""}
            className="input"
            inputMode="tel"
          />
        </div>
        <SubmitButton>Simpan</SubmitButton>
      </ActionForm>
      <form action={signOutAction}>
        <button className="btn-ghost">Log out</button>
      </form>
    </div>
  );
}
