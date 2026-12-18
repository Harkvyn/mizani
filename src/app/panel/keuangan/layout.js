import { requireStaff } from "@/lib/session";
import { PageHeader } from "@/components/PageHeader";
import { FinanceTabs } from "./FinanceTabs";

export default async function KeuanganLayout({ children }) {
  await requireStaff(["ADMIN", "KEUANGAN"]);
  return (
    <div className="max-w-6xl">
      <PageHeader title="Finance" description="Tagihan, pengeluaran, dan laporan profit." />
      <FinanceTabs />
      <div className="mt-6">{children}</div>
    </div>
  );
}
