import { Suspense } from "react";

import { ServicesManager } from "@/components/admin/services-manager";
import { requireRole } from "@/lib/modules/auth/guards";
import { listCategories, listServices } from "@/lib/modules/catalog/catalog";
import { listStaff } from "@/lib/modules/staff/staff";

export const metadata = {
  title: "Services",
  robots: { index: false, follow: false },
};

export default function AdminServicesPage() {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Loading services…</p>}>
      <ServicesData />
    </Suspense>
  );
}

async function ServicesData() {
  await requireRole(["ADMIN"], "/admin/services");
  const [services, categories, staff] = await Promise.all([listServices(), listCategories(), listStaff()]);

  return (
    <ServicesManager
      services={services.map((service) => ({
        id: service.id,
        categoryId: service.categoryId,
        categoryName: service.category?.name ?? null,
        categoryActive: service.category?.isActive ?? null,
        name: service.name,
        slug: service.slug,
        description: service.description,
        durationMinutes: service.durationMinutes,
        priceCad: service.priceCad.toString(),
        durations: service.durations.map((duration) => ({
          id: duration.id,
          durationMinutes: duration.durationMinutes,
          priceCad: duration.priceCad.toString(),
          isActive: duration.isActive,
        })),
        bufferBeforeMinutes: service.bufferBeforeMinutes,
        bufferAfterMinutes: service.bufferAfterMinutes,
        isActive: service.isActive,
        staffIds: service.staff.map((row) => row.staffId),
      }))}
      categories={categories.map((category) => ({
        id: category.id,
        name: category.name,
        isActive: category.isActive,
      }))}
      therapists={staff.map((member) => ({
        id: member.id,
        displayName: member.displayName,
        isActive: member.isActive,
      }))}
    />
  );
}
