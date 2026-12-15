"use client";

import { useState } from "react";
import { Plus } from "lucide-react";

import { saveTaxAction, toggleTaxAction } from "@/app/(admin)/admin/clinic-actions";
import { ActionForm, EditButton, TextField, ToggleAction } from "@/components/admin/admin-forms";
import { Modal } from "@/components/ui/modal";

export type TaxRow = {
  id: string;
  name: string;
  ratePercent: string;
  sortOrder: number;
  isActive: boolean;
};

export function TaxesManager({ taxes }: { taxes: TaxRow[] }) {
  const [editing, setEditing] = useState<TaxRow | "new" | null>(null);
  const isNew = editing === "new";
  const editingRow = typeof editing === "object" ? editing : null;

  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold text-ink">Taxes</h1>
          <p className="mt-1 max-w-2xl text-sm text-muted">
            Add applicable taxes. Active rates will be summed and applied to tax-exclusive service prices; bookings and emails will show subtotal, tax, and total.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setEditing("new")}
          className="inline-flex items-center gap-2 rounded-full bg-olive px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-olive-dark"
        >
          <Plus className="h-4 w-4" aria-hidden />
          New tax
        </button>
      </div>

      <div className="relative mt-6 overflow-x-auto rounded-2xl border border-line bg-white">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-line bg-sage/60 text-xs uppercase tracking-wide text-muted">
            <tr>
              <th scope="col" className="px-4 py-3">Name</th>
              <th scope="col" className="px-4 py-3">Rate</th>
              <th scope="col" className="px-4 py-3">Active</th>
              <th scope="col" className="px-4 py-3"><span className="sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {taxes.length === 0 ? (
              <tr>
                <td colSpan={4} className="px-4 py-8 text-muted">No taxes configured yet.</td>
              </tr>
            ) : null}
            {taxes.map((tax) => (
              <tr key={tax.id}>
                <td className="px-4 py-3 font-semibold text-ink">{tax.name}</td>
                <td className="px-4 py-3">{tax.ratePercent}%</td>
                <td className="px-4 py-3">
                  <ToggleAction
                    label={tax.isActive ? `Deactivate ${tax.name}` : `Activate ${tax.name}`}
                    checked={tax.isActive}
                    action={toggleTaxAction}
                    hidden={{ id: tax.id }}
                  />
                </td>
                <td className="px-4 py-3 text-right">
                  <EditButton label={`Edit ${tax.name}`} onEdit={() => setEditing(tax)} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Modal open={editing !== null} onClose={() => setEditing(null)} title={isNew ? "New tax" : `Edit ${editingRow?.name ?? "tax"}`}>
        <ActionForm
          action={saveTaxAction}
          submitLabel={isNew ? "Create tax" : "Save changes"}
          onCancel={() => setEditing(null)}
          onSuccess={() => setEditing(null)}
        >
          {(fieldErrors) => (
            <>
              {editingRow ? <input type="hidden" name="id" value={editingRow.id} /> : null}
              <TextField
                name="name"
                label="Tax name"
                required
                defaultValue={editingRow?.name ?? ""}
                error={fieldErrors.name}
                hint="For example, GST."
              />
              <TextField
                name="ratePercent"
                label="Rate (%)"
                type="number"
                min={0}
                max={100}
                step={0.0001}
                required
                defaultValue={editingRow?.ratePercent ?? ""}
                error={fieldErrors.ratePercent}
              />
              <TextField
                name="sortOrder"
                label="Sort order"
                type="number"
                min={0}
                max={999}
                defaultValue={editingRow?.sortOrder ?? 0}
                error={fieldErrors.sortOrder}
                hint="Lower numbers appear first."
              />
              <p className="text-sm text-muted">
                Taxes are calculated separately on the service subtotal, then summed. Changing a rate will not alter future booking tax snapshots.
              </p>
            </>
          )}
        </ActionForm>
      </Modal>
    </div>
  );
}
