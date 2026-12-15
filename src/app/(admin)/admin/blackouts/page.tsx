import { Suspense } from "react";

import { BlackoutsManager } from "@/components/admin/blackouts-manager";
import { requireRole } from "@/lib/modules/auth/guards";
import { listClosures } from "@/lib/modules/clinic/clinic-config";

export const metadata = {
  title: "Blackouts",
  robots: { index: false, follow: false },
};

function dateValue(value: Date | string) {
  return typeof value === "string" ? value.slice(0, 10) : value.toISOString().slice(0, 10);
}

export default function AdminBlackoutsPage() {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Loading blackouts…</p>}>
      <BlackoutsData />
    </Suspense>
  );
}

async function BlackoutsData() {
  await requireRole(["ADMIN"], "/admin/blackouts");
  const closures = await listClosures();

  return (
    <BlackoutsManager
      closures={closures.map((closure) => ({
        id: closure.id,
        name: closure.name,
        startDate: dateValue(closure.startDate),
        startMinute: closure.startMinute,
        endDate: dateValue(closure.endDate),
        endMinute: closure.endMinute,
        isActive: closure.isActive,
      }))}
    />
  );
}
