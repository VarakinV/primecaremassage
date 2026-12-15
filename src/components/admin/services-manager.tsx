"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown, ChevronUp, GripVertical, Plus, Trash2 } from "lucide-react";

import {
  deleteServiceAction,
  reorderServicesAction,
  saveServiceAction,
  toggleServiceActiveAction,
} from "@/app/(admin)/admin/actions";
import { ActionForm, DeleteButton, EditButton, SwitchInput, TextField, ToggleAction } from "@/components/admin/admin-forms";
import { NameSlugFields } from "@/components/admin/name-slug-fields";
import { inputClass, labelClass } from "@/components/auth/field";
import { Modal } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toaster";

export type ServiceRow = {
  id: string;
  categoryId: string | null;
  categoryName: string | null;
  categoryActive: boolean | null;
  name: string;
  slug: string;
  description: string | null;
  durationMinutes: number;
  priceCad: string;
  durations: Array<{ id: string; durationMinutes: number; priceCad: string; isActive: boolean }>;
  bufferBeforeMinutes: number;
  bufferAfterMinutes: number;
  isActive: boolean;
  staffIds: string[];
};


export type TherapistOption = {
  id: string;
  displayName: string;
  isActive: boolean;
};

export type CategoryOption = {
  id: string;
  name: string;
  isActive: boolean;
};

export function ServicesManager({
  services,
  categories,
  therapists,
}: {
  services: ServiceRow[];
  categories: CategoryOption[];
  therapists: TherapistOption[];
}) {
  const [editing, setEditing] = useState<ServiceRow | "new" | null>(null);
  const isNew = editing === "new";
  const editingRow = typeof editing === "object" ? editing : null;

  const router = useRouter();
  const toast = useToast();
  const [orderOverride, setOrderOverride] = useState<string[] | null>(null);
  const [dragId, setDragId] = useState<string | null>(null);
  const [isReordering, startReordering] = useTransition();

  const rows = useMemo(() => {
    if (!orderOverride) return services;
    const byId = new Map(services.map((service) => [service.id, service]));
    const ordered = orderOverride
      .map((id) => byId.get(id))
      .filter((service): service is ServiceRow => Boolean(service));
    const remaining = services.filter((service) => !orderOverride.includes(service.id));
    return [...ordered, ...remaining];
  }, [services, orderOverride]);

  function persistOrder(next: ServiceRow[]) {
    setOrderOverride(next.map((service) => service.id));
    startReordering(async () => {
      const formData = new FormData();
      formData.set("order", next.map((service) => service.id).join(","));
      const result = await reorderServicesAction(formData);
      if (result.status === "success") {
        toast("success", result.message ?? "Service order saved.");
        router.refresh();
      } else {
        setOrderOverride(null);
        toast("error", result.message ?? "Could not save the service order.");
      }
    });
  }

  function move(index: number, delta: number) {
    const target = index + delta;
    if (target < 0 || target >= rows.length) return;
    const next = [...rows];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    persistOrder(next);
  }

  function dropOn(targetId: string) {
    if (!dragId || dragId === targetId) return;
    const from = rows.findIndex((service) => service.id === dragId);
    const to = rows.findIndex((service) => service.id === targetId);
    setDragId(null);
    if (from === -1 || to === -1) return;
    const next = [...rows];
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved);
    persistOrder(next);
  }

  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold text-ink">Services</h1>
          <p className="mt-1 text-sm text-muted">
            Services you offer. Prices and durations here are authoritative for bookings.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setEditing("new")}
          className="inline-flex items-center gap-2 rounded-full bg-olive px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-olive-dark"
        >
          <Plus className="h-4 w-4" aria-hidden />
          New service
        </button>
      </div>

      <div className="mt-6 relative overflow-x-auto rounded-2xl border border-line bg-white">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-line bg-sage/60 text-xs uppercase tracking-wide text-muted">
            <tr>
              <th scope="col" className="px-2 py-3"><span className="sr-only">Order</span></th>
              <th scope="col" className="px-4 py-3">Name</th>
              <th scope="col" className="px-4 py-3">Category</th>
              <th scope="col" className="px-4 py-3">Price</th>
              <th scope="col" className="px-4 py-3">Duration</th>
              <th scope="col" className="px-4 py-3">Buffers</th>
              <th scope="col" className="px-4 py-3">Therapists</th>
              <th scope="col" className="px-4 py-3">Active</th>
              <th scope="col" className="px-4 py-3">
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.length === 0 ? (
              <tr>
                <td colSpan={9} className="px-4 py-8 text-muted">
                  No services yet. Use “New service” to add the first one.
                </td>
              </tr>
            ) : null}
            {rows.map((service, index) => (
              <tr
                key={service.id}
                draggable={!isReordering}
                onDragStart={() => setDragId(service.id)}
                onDragOver={(event) => event.preventDefault()}
                onDrop={(event) => {
                  event.preventDefault();
                  dropOn(service.id);
                }}
                onDragEnd={() => setDragId(null)}
                className={`transition-colors ${dragId === service.id ? "bg-sage/40" : ""} ${isReordering ? "opacity-80" : ""}`}
              >
                <td className="px-2 py-3">
                  <div className="flex items-center gap-1">
                    <GripVertical className="h-4 w-4 shrink-0 cursor-grab text-muted" aria-hidden />
                    <div className="flex flex-col">
                      <button
                        type="button"
                        onClick={() => move(index, -1)}
                        disabled={index === 0 || isReordering}
                        aria-label={`Move ${service.name} up`}
                        className="rounded p-0.5 text-muted hover:bg-cream hover:text-ink disabled:cursor-not-allowed disabled:opacity-30"
                      >
                        <ChevronUp className="h-4 w-4" aria-hidden />
                      </button>
                      <button
                        type="button"
                        onClick={() => move(index, 1)}
                        disabled={index === rows.length - 1 || isReordering}
                        aria-label={`Move ${service.name} down`}
                        className="rounded p-0.5 text-muted hover:bg-cream hover:text-ink disabled:cursor-not-allowed disabled:opacity-30"
                      >
                        <ChevronDown className="h-4 w-4" aria-hidden />
                      </button>
                    </div>
                  </div>
                </td>
                <td className="px-4 py-3">
                  <p className="font-semibold text-ink">{service.name}</p>
                  <p className="text-xs text-muted">{service.slug}</p>
                </td>
                <td className="px-4 py-3">
                  {service.categoryName ? (
                    <span className="inline-flex flex-col">
                      <span>{service.categoryName}</span>
                      {service.categoryActive === false ? (
                        <span className="text-xs text-red-700">Category deactivated</span>
                      ) : null}
                    </span>
                  ) : (
                    <span className="text-muted">No category</span>
                  )}
                </td>
                <td className="px-4 py-3">${service.priceCad}</td>
                <td className="px-4 py-3">
                  {service.durations.length > 0
                    ? service.durations
                        .map((duration) => `${duration.durationMinutes} min · $${duration.priceCad}`)
                        .join(", ")
                    : `${service.durationMinutes} min`}
                </td>
                <td className="px-4 py-3">
                  {service.bufferBeforeMinutes} / {service.bufferAfterMinutes} min
                </td>
                <td className="px-4 py-3">
                  {service.staffIds.length === 0 ? (
                    <span className="text-muted">None</span>
                  ) : (
                    service.staffIds
                      .map((id) => therapists.find((therapist) => therapist.id === id)?.displayName ?? "Unknown")
                      .join(", ")
                  )}
                </td>
                <td className="px-4 py-3">
                  <ToggleAction
                    label={service.isActive ? `Deactivate ${service.name}` : `Activate ${service.name}`}
                    checked={service.isActive}
                    action={toggleServiceActiveAction}
                    hidden={{ id: service.id }}
                  />
                </td>
                <td className="px-4 py-3">
                  <div className="flex items-center justify-end gap-1">
                    <EditButton label={`Edit ${service.name}`} onEdit={() => setEditing(service)} />
                    <DeleteButton label={service.name} action={deleteServiceAction} hidden={{ id: service.id }} />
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
        title={isNew ? "New service" : `Edit ${editingRow?.name ?? "service"}`}
      >
        <ActionForm
          action={saveServiceAction}
          submitLabel={isNew ? "Create service" : "Save changes"}
          onCancel={() => setEditing(null)}
          onSuccess={() => setEditing(null)}
        >
          {(fieldErrors) => (
            <>
              {editingRow ? <input type="hidden" name="id" value={editingRow.id} /> : null}
              <NameSlugFields
                key={`${editingRow?.id ?? "new"}-name`}
                idPrefix="service-"
                nameLabel="Name"
                defaultName={editingRow?.name ?? ""}
                defaultSlug={editingRow?.slug ?? ""}
                nameError={fieldErrors.name}
                slugError={fieldErrors.slug}
              />
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="categoryId" className={labelClass}>
                    Category
                  </label>
                  <select
                    id="categoryId"
                    name="categoryId"
                    defaultValue={editingRow?.categoryId ?? ""}
                    className={inputClass}
                  >
                    <option value="">No category</option>
                    {categories.map((category) => (
                      <option key={category.id} value={category.id}>
                        {category.name}
                        {category.isActive ? "" : " (inactive)"}
                      </option>
                    ))}
                  </select>
                  {fieldErrors.categoryId ? (
                    <p role="alert" className="mt-1.5 text-sm text-red-700">
                      {fieldErrors.categoryId}
                    </p>
                  ) : null}
                </div>
                <TextField
                  name="bufferBeforeMinutes"
                  label="Buffer before (minutes)"
                  type="number"
                  defaultValue={editingRow?.bufferBeforeMinutes ?? 0}
                  error={fieldErrors.bufferBeforeMinutes}
                />
                <TextField
                  name="bufferAfterMinutes"
                  label="Buffer after (minutes)"
                  type="number"
                  defaultValue={editingRow?.bufferAfterMinutes ?? 0}
                  error={fieldErrors.bufferAfterMinutes}
                />
              </div>
              <DurationsEditor
                key={`${editingRow?.id ?? "new"}-durations`}
                initial={editingRow?.durations ?? []}
                error={fieldErrors.durations}
              />
              <div>
                <label htmlFor="description" className={labelClass}>
                  Description (optional)
                </label>
                <textarea
                  id="description"
                  name="description"
                  rows={3}
                  defaultValue={editingRow?.description ?? ""}
                  className={inputClass}
                />
              </div>
              <SwitchInput name="isActive" label="Available to book" defaultChecked={editingRow?.isActive ?? true} />
              <fieldset>
                <legend className="mb-1.5 block text-sm font-medium text-ink">Therapists offering this service</legend>
                {therapists.length === 0 ? (
                  <p className="text-sm text-muted">No therapists yet. Add one on the Therapists page.</p>
                ) : (
                  <div className="grid gap-2 sm:grid-cols-2">
                    {therapists.map((therapist) => (
                      <label key={therapist.id} className="flex items-center gap-2 text-sm text-ink">
                        <input
                          type="checkbox"
                          name="staffIds"
                          value={therapist.id}
                          defaultChecked={editingRow?.staffIds.includes(therapist.id) ?? false}
                          className="h-4 w-4 accent-olive"
                        />
                        {therapist.displayName}
                        {therapist.isActive ? null : <span className="text-xs text-muted">(inactive)</span>}
                      </label>
                    ))}
                  </div>
                )}
              </fieldset>
            </>
          )}
        </ActionForm>
      </Modal>
    </div>
  );
}

type DurationRow = { key: string; durationMinutes: string; priceCad: string };

function DurationsEditor({ initial, error }: { initial: ServiceRow["durations"]; error?: string }) {
  const [rows, setRows] = useState<DurationRow[]>(() =>
    initial.length > 0
      ? initial.map((duration) => ({
          key: duration.id,
          durationMinutes: String(duration.durationMinutes),
          priceCad: duration.priceCad,
        }))
      : [{ key: "duration-0", durationMinutes: "", priceCad: "" }],
  );
  const [nextKey, setNextKey] = useState(1);

  function update(key: string, patch: Partial<DurationRow>) {
    setRows((current) => current.map((row) => (row.key === key ? { ...row, ...patch } : row)));
  }

  function addRow() {
    setRows((current) => [...current, { key: `duration-new-${nextKey}`, durationMinutes: "", priceCad: "" }]);
    setNextKey((value) => value + 1);
  }

  function removeRow(key: string) {
    setRows((current) => (current.length <= 1 ? current : current.filter((row) => row.key !== key)));
  }

  return (
    <fieldset className="rounded-xl border border-line p-4">
      <legend className="px-1 text-sm font-medium text-ink">Durations and prices (CAD)</legend>
      <p className="text-xs text-muted">Add each bookable length with its own price. At least one is required.</p>
      <div className="mt-3 space-y-2">
        {rows.map((row, index) => (
          <div key={row.key} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] items-end gap-2">
            <div>
              <label htmlFor={`duration-${index}`} className={labelClass}>Duration (minutes)</label>
              <input
                id={`duration-${index}`}
                name="durationMinutes"
                type="number"
                min={15}
                max={240}
                required
                value={row.durationMinutes}
                onChange={(event) => update(row.key, { durationMinutes: event.target.value })}
                className={inputClass}
              />
            </div>
            <div>
              <label htmlFor={`price-${index}`} className={labelClass}>Price (CAD)</label>
              <input
                id={`price-${index}`}
                name="priceCad"
                type="text"
                inputMode="decimal"
                required
                value={row.priceCad}
                onChange={(event) => update(row.key, { priceCad: event.target.value })}
                className={inputClass}
              />
            </div>
            <button
              type="button"
              onClick={() => removeRow(row.key)}
              disabled={rows.length <= 1}
              aria-label="Remove duration"
              title="Remove duration"
              className="mb-0.5 rounded-lg p-2 text-muted transition-colors hover:bg-red-50 hover:text-red-700 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Trash2 className="h-4 w-4" aria-hidden />
            </button>
          </div>
        ))}
      </div>
      <button
        type="button"
        onClick={addRow}
        className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-olive px-3 py-1.5 text-xs font-semibold text-olive transition-colors hover:bg-sage"
      >
        <Plus className="h-3.5 w-3.5" aria-hidden />
        Add duration
      </button>
      {error ? <p role="alert" className="mt-2 text-sm text-red-700">{error}</p> : null}
    </fieldset>
  );
}
