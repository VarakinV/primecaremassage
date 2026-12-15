"use client";

import { useState } from "react";
import { Plus } from "lucide-react";

import { saveCategoryAction, toggleCategoryActiveAction } from "@/app/(admin)/admin/actions";
import { ActionForm, EditButton, SwitchInput, TextField, ToggleAction } from "@/components/admin/admin-forms";
import { NameSlugFields } from "@/components/admin/name-slug-fields";
import { Modal } from "@/components/ui/modal";

export type CategoryRow = {
  id: string;
  name: string;
  slug: string;
  sortOrder: number;
  isActive: boolean;
  serviceCount: number;
};

export function CategoriesManager({ categories }: { categories: CategoryRow[] }) {
  const [editing, setEditing] = useState<CategoryRow | "new" | null>(null);
  const isNew = editing === "new";
  const editingRow = typeof editing === "object" ? editing : null;

  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold text-ink">Service categories</h1>
          <p className="mt-1 text-sm text-muted">
            Group your services. Deactivating a category hides all of its services from new bookings.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setEditing("new")}
          className="inline-flex items-center gap-2 rounded-full bg-olive px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-olive-dark"
        >
          <Plus className="h-4 w-4" aria-hidden />
          New category
        </button>
      </div>

      <div className="mt-6 relative overflow-x-auto rounded-2xl border border-line bg-white">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-line bg-sage/60 text-xs uppercase tracking-wide text-muted">
            <tr>
              <th scope="col" className="px-4 py-3">Name</th>
              <th scope="col" className="px-4 py-3">Sort order</th>
              <th scope="col" className="px-4 py-3">Services</th>
              <th scope="col" className="px-4 py-3">Active</th>
              <th scope="col" className="px-4 py-3">
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {categories.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-muted">
                  No categories yet. Use “New category” to add the first one.
                </td>
              </tr>
            ) : null}
            {categories.map((category) => (
              <tr key={category.id}>
                <td className="px-4 py-3">
                  <p className="font-semibold text-ink">{category.name}</p>
                  <p className="text-xs text-muted">{category.slug}</p>
                </td>
                <td className="px-4 py-3">{category.sortOrder}</td>
                <td className="px-4 py-3">{category.serviceCount}</td>
                <td className="px-4 py-3">
                  <ToggleAction
                    label={category.isActive ? `Deactivate ${category.name}` : `Activate ${category.name}`}
                    checked={category.isActive}
                    action={toggleCategoryActiveAction}
                    hidden={{ id: category.id }}
                  />
                </td>
                <td className="px-4 py-3">
                  <div className="flex items-center justify-end gap-1">
                    <EditButton label={`Edit ${category.name}`} onEdit={() => setEditing(category)} />
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Modal
        open={editing !== null}
        onClose={() => setEditing(null)}
        title={isNew ? "New category" : `Edit ${editingRow?.name ?? "category"}`}
      >
        <ActionForm
          action={saveCategoryAction}
          submitLabel={isNew ? "Create category" : "Save changes"}
          onCancel={() => setEditing(null)}
          onSuccess={() => setEditing(null)}
        >
          {(fieldErrors) => (
            <>
              {editingRow ? <input type="hidden" name="id" value={editingRow.id} /> : null}
              <NameSlugFields
                key={editingRow?.id ?? "new"}
                idPrefix="category-"
                nameLabel="Name"
                defaultName={editingRow?.name ?? ""}
                defaultSlug={editingRow?.slug ?? ""}
                nameError={fieldErrors.name}
                slugError={fieldErrors.slug}
              />
              <TextField
                name="sortOrder"
                label="Sort order"
                type="number"
                defaultValue={editingRow?.sortOrder ?? 0}
                error={fieldErrors.sortOrder}
                hint="Lower numbers appear first."
              />
              <SwitchInput name="isActive" label="Active" defaultChecked={editingRow?.isActive ?? true} />
            </>
          )}
        </ActionForm>
      </Modal>
    </div>
  );
}
