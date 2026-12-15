"use client";

import { useState } from "react";
import { Plus } from "lucide-react";

import { saveClosureAction, toggleClosureAction } from "@/app/(admin)/admin/clinic-actions";
import { ActionForm, EditButton, TextField, ToggleAction } from "@/components/admin/admin-forms";
import { inputClass, labelClass } from "@/components/auth/field";
import { Modal } from "@/components/ui/modal";

export type ClosureRow = {
  id: string;
  name: string | null;
  startDate: string;
  startMinute: number;
  endDate: string;
  endMinute: number;
  isActive: boolean;
};

function minuteToTime(value: number) {
  if (value === 1440) return "";
  const hours = Math.floor(value / 60).toString().padStart(2, "0");
  const minutes = (value % 60).toString().padStart(2, "0");
  return `${hours}:${minutes}`;
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en-CA", {
    dateStyle: "medium",
    timeZone: "UTC",
  }).format(new Date(`${value}T00:00:00.000Z`));
}

function formatTime(value: number) {
  if (value === 1440) return "midnight";
  return new Intl.DateTimeFormat("en-CA", {
    hour: "numeric",
    minute: "2-digit",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(2020, 0, 1, Math.floor(value / 60), value % 60)));
}

export function BlackoutsManager({ closures }: { closures: ClosureRow[] }) {
  const [editing, setEditing] = useState<ClosureRow | "new" | null>(null);
  const isNew = editing === "new";
  const editingRow = typeof editing === "object" ? editing : null;

  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold text-ink">Blackouts</h1>
          <p className="mt-1 text-sm text-muted">Mark clinic closures or unavailable date and time ranges.</p>
        </div>
        <button
          type="button"
          onClick={() => setEditing("new")}
          className="inline-flex items-center gap-2 rounded-full bg-olive px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-olive-dark"
        >
          <Plus className="h-4 w-4" aria-hidden />
          New blackout
        </button>
      </div>

      <div className="relative mt-6 overflow-x-auto rounded-2xl border border-line bg-white">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-line bg-sage/60 text-xs uppercase tracking-wide text-muted">
            <tr>
              <th scope="col" className="px-4 py-3">Blackout</th>
              <th scope="col" className="px-4 py-3">From</th>
              <th scope="col" className="px-4 py-3">Until</th>
              <th scope="col" className="px-4 py-3">Active</th>
              <th scope="col" className="px-4 py-3"><span className="sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {closures.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-muted">No blackouts configured.</td>
              </tr>
            ) : null}
            {closures.map((closure) => (
              <tr key={closure.id}>
                <td className="px-4 py-3 font-semibold text-ink">{closure.name || "Clinic closed"}</td>
                <td className="px-4 py-3">
                  {formatDate(closure.startDate)}
                  {closure.startMinute === 0 && closure.endMinute === 1440 ? null : ` · ${formatTime(closure.startMinute)}`}
                </td>
                <td className="px-4 py-3">
                  {formatDate(closure.endDate)}
                  {closure.startMinute === 0 && closure.endMinute === 1440 ? null : ` · ${formatTime(closure.endMinute)}`}
                </td>
                <td className="px-4 py-3">
                  <ToggleAction
                    label={closure.isActive ? "Deactivate blackout" : "Activate blackout"}
                    checked={closure.isActive}
                    action={toggleClosureAction}
                    hidden={{ id: closure.id }}
                  />
                </td>
                <td className="px-4 py-3 text-right">
                  <EditButton label={`Edit ${closure.name || "blackout"}`} onEdit={() => setEditing(closure)} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Modal
        open={editing !== null}
        onClose={() => setEditing(null)}
        title={isNew ? "New blackout" : `Edit ${editingRow?.name || "blackout"}`}
      >
        <ActionForm
          action={saveClosureAction}
          submitLabel={isNew ? "Create blackout" : "Save changes"}
          onCancel={() => setEditing(null)}
          onSuccess={() => setEditing(null)}
        >
          {(fieldErrors) => (
            <ClosureFields
              key={editingRow?.id ?? "new"}
              closure={editingRow}
              fieldErrors={fieldErrors}
            />
          )}
        </ActionForm>
      </Modal>
    </div>
  );
}

function ClosureFields({
  closure,
  fieldErrors,
}: {
  closure: ClosureRow | null;
  fieldErrors: Record<string, string>;
}) {
  const [allDay, setAllDay] = useState(
    closure ? closure.startMinute === 0 && closure.endMinute === 1440 : true,
  );
  const [endAtMidnight, setEndAtMidnight] = useState(
    closure ? closure.endMinute === 1440 && !(closure.startMinute === 0 && closure.endMinute === 1440) : false,
  );

  return (
    <>
      {closure ? <input type="hidden" name="id" value={closure.id} /> : null}
      <TextField
        name="name"
        label="Name (optional)"
        defaultValue={closure?.name ?? ""}
        error={fieldErrors.name}
        hint="For example, holiday or maintenance."
      />
      <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-ink">
        <input
          type="checkbox"
          name="allDay"
          checked={allDay}
          onChange={(event) => {
            const checked = event.target.checked;
            setAllDay(checked);
            if (checked) setEndAtMidnight(false);
          }}
          className="h-4 w-4 accent-olive"
        />
        All day
      </label>
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField
          name="startDate"
          label="Start date"
          type="date"
          required
          defaultValue={closure?.startDate ?? ""}
          error={fieldErrors.startDate}
        />
        <TextField
          name="endDate"
          label="End date"
          type="date"
          required
          defaultValue={closure?.endDate ?? ""}
          error={fieldErrors.endDate}
        />
        {allDay ? null : (
          <>
            <TextField
              name="startTime"
              label="Start time"
              type="time"
              required
              defaultValue={closure ? minuteToTime(closure.startMinute) : ""}
              error={fieldErrors.startTime}
            />
            <div>
              {endAtMidnight ? (
                <>
                  <p className={labelClass}>End time</p>
                  <p className={`${inputClass} text-muted`}>Midnight</p>
                </>
              ) : (
                <TextField
                  name="endTime"
                  label="End time"
                  type="time"
                  required
                  defaultValue={closure ? minuteToTime(closure.endMinute) : ""}
                  error={fieldErrors.endTime}
                />
              )}
              <label className="mt-1 inline-flex cursor-pointer items-center gap-1.5 text-xs text-muted">
                <input
                  type="checkbox"
                  checked={endAtMidnight}
                  onChange={(event) => setEndAtMidnight(event.target.checked)}
                  className="h-3.5 w-3.5 accent-olive"
                />
                Ends at midnight
              </label>
              {endAtMidnight ? <input type="hidden" name="endTime" value="" /> : null}
            </div>
          </>
        )}
        <input type="hidden" name="endAtMidnight" value={String(endAtMidnight)} />
        {allDay ? (
          <>
            <input type="hidden" name="startTime" value="" />
            <input type="hidden" name="endTime" value="" />
          </>
        ) : null}
      </div>
      {fieldErrors.form ? (
        <p role="alert" className="text-sm text-red-700">{fieldErrors.form}</p>
      ) : null}
      <p className="text-sm text-muted">Dates and times use the clinic timezone, America/Edmonton.</p>
    </>
  );
}
