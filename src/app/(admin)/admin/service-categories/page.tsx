import { Suspense } from "react";

import { CategoriesManager } from "@/components/admin/categories-manager";
import { requireRole } from "@/lib/modules/auth/guards";
import { listCategories } from "@/lib/modules/catalog/catalog";

export const metadata = {
  title: "Service categories",
  robots: { index: false, follow: false },
};

export default function AdminServiceCategoriesPage() {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Loading categories…</p>}>
      <CategoriesData />
    </Suspense>
  );
}

async function CategoriesData() {
  await requireRole(["ADMIN"], "/admin/service-categories");
  const categories = await listCategories();

  return (
    <CategoriesManager
      categories={categories.map((category) => ({
        id: category.id,
        name: category.name,
        slug: category.slug,
        sortOrder: category.sortOrder,
        isActive: category.isActive,
        serviceCount: category._count.services,
      }))}
    />
  );
}
