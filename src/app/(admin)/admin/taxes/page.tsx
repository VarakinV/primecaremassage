import { Suspense } from "react";

import { TaxesManager } from "@/components/admin/taxes-manager";
import { requireRole } from "@/lib/modules/auth/guards";
import { listTaxes } from "@/lib/modules/clinic/clinic-config";

export const metadata = {
  title: "Taxes",
  robots: { index: false, follow: false },
};

export default function AdminTaxesPage() {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Loading taxes…</p>}>
      <TaxesData />
    </Suspense>
  );
}

async function TaxesData() {
  await requireRole(["ADMIN"], "/admin/taxes");
  const taxes = await listTaxes();

  return (
    <TaxesManager
      taxes={taxes.map((tax) => ({
        id: tax.id,
        name: tax.name,
        ratePercent: tax.ratePercent.toString(),
        sortOrder: tax.sortOrder,
        isActive: tax.isActive,
      }))}
    />
  );
}
