"use client";

import {
  ActionForm,
  DeleteButton,
  TextField,
  ToggleAction,
} from "@/components/admin/admin-forms";
import { inputClass, labelClass } from "@/components/auth/field";
import {
  createStaffBlackoutAction,
  deleteStaffBlackoutAction,
  toggleStaffBlackoutAction,
} from "@/app/(staff)/staff/actions";

type Blackout = {
  id: string;
  name: string | null;
  whenLabel: string;
  isActive: boolean;
};

export function StaffBlackoutsManager({ blackouts }: { blackouts: Blackout[] }) {
  return (
    <div className="rounded-2xl border border-line bg-white p-5 sm:p-6">
      <h2 className="font-display text-lg font-semibold text-ink">Time off and blocked days</h2>
      <p className="mt-1 text-sm text-muted">
        Add vacation, appointments, or any period you are unavailable. Blocked times are removed from online
        availability.
      </p>

      <div className="mt-4">
        <ActionForm action={createStaffBlackoutAction} submitLabel="Add time off">
          {() => (
            <div className="grid gap-3 sm:grid-cols-2">
              <TextField name="name" label="Label (optional)" hint="For example: Vacation or Dentist" />
              <div className="hidden sm:block" />
              <div>
                <label htmlFor="startDate" className={labelClass}>Start date</label>
                <input id="startDate" name="startDate" type="date" required className={inputClass} />
              </div>
              <div>
                <label htmlFor="start" className={labelClass}>Start time</label>
                <input id="start" name="start" type="time" required defaultValue="09:00" className={inputClass} />
              </div>
              <div>
                <label htmlFor="endDate" className={labelClass}>End date</label>
                <input id="endDate" name="endDate" type="date" required className={inputClass} />
              </div>
              <div>
                <label htmlFor="end" className={labelClass}>End time</label>
                <input id="end" name="end" type="time" required defaultValue="17:00" className={inputClass} />
              </div>
            </div>
          )}
        </ActionForm>
      </div>

      <div className="mt-6">
        {blackouts.length === 0 ? (
          <p className="rounded-xl border border-line bg-cream px-4 py-3 text-sm text-muted">No time off added yet.</p>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-line">
            <table className="w-full text-left text-sm">
              <thead className="bg-cream text-xs uppercase tracking-wide text-muted">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">When</th>
                  <th className="px-4 py-2.5 font-semibold">Label</th>
                  <th className="px-4 py-2.5 font-semibold">Active</th>
                  <th className="px-4 py-2.5 text-right font-semibold">Remove</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {blackouts.map((blackout) => (
                  <tr key={blackout.id}>
                    <td className="px-4 py-3 text-ink">{blackout.whenLabel}</td>
                    <td className="px-4 py-3 text-muted">{blackout.name ?? "—"}</td>
                    <td className="px-4 py-3">
                      <ToggleAction
                        label={blackout.isActive ? "Deactivate time off" : "Activate time off"}
                        checked={blackout.isActive}
                        action={toggleStaffBlackoutAction}
                        hidden={{ id: blackout.id }}
                      />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <DeleteButton
                        label={blackout.whenLabel}
                        action={deleteStaffBlackoutAction}
                        hidden={{ id: blackout.id }}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
