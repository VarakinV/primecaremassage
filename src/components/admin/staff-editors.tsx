"use client";

import { useState } from "react";
import { Plus, UserRoundPlus } from "lucide-react";

import {
  addSelfTherapistAction,
  createStaffAction,
  saveStaffServicesAction,
  setStaffActiveAction,
  updateStaffAction,
} from "@/app/(admin)/admin/actions";
import { ActionForm, EditButton, TextField, ToggleAction } from "@/components/admin/admin-forms";
import { inputClass, labelClass } from "@/components/auth/field";
import { Modal } from "@/components/ui/modal";

export type StaffRow = {
  id: string;
  displayName: string;
  email: string;
  emailVerified: boolean;
  isActive: boolean;
  gender: "FEMALE" | "MALE" | null;
  serviceIds: string[];
};

export type StaffServiceOption = {
  id: string;
  name: string;
  isActive: boolean;
};

export function StaffEditors({
  staff,
  services,
  canAddSelfProfile,
  defaultDisplayName,
}: {
  staff: StaffRow[];
  services: StaffServiceOption[];
  canAddSelfProfile: boolean;
  defaultDisplayName: string;
}) {
  const [editing, setEditing] = useState<StaffRow | "new" | null>(null);
  const [addingSelf, setAddingSelf] = useState(false);
  const isNew = editing === "new";
  const editingRow = typeof editing === "object" ? editing : null;

  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold text-ink">Therapists</h1>
          <p className="mt-1 text-sm text-muted">
            Assign services here or from each service&apos;s edit dialog. Both views keep the same assignment list.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {canAddSelfProfile ? (
            <button
              type="button"
              onClick={() => setAddingSelf(true)}
              className="inline-flex items-center gap-2 rounded-full border border-olive px-5 py-2.5 text-sm font-semibold text-olive transition-colors hover:bg-sage"
            >
              <UserRoundPlus className="h-4 w-4" aria-hidden />
              Add my therapist profile
            </button>
          ) : null}
          <button
            type="button"
            onClick={() => setEditing("new")}
            className="inline-flex items-center gap-2 rounded-full bg-olive px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-olive-dark"
          >
            <Plus className="h-4 w-4" aria-hidden />
            New therapist
          </button>
        </div>
      </div>

      <div className="relative mt-6 overflow-x-auto rounded-2xl border border-line bg-white">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-line bg-sage/60 text-xs uppercase tracking-wide text-muted">
            <tr>
              <th scope="col" className="px-4 py-3">Name</th>
              <th scope="col" className="px-4 py-3">Gender</th>
              <th scope="col" className="px-4 py-3">Services</th>
              <th scope="col" className="px-4 py-3">Active</th>
              <th scope="col" className="px-4 py-3"><span className="sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {staff.length === 0 ? (
              <tr><td colSpan={5} className="px-4 py-8 text-muted">No therapists yet. Use “New therapist” to add the first one.</td></tr>
            ) : null}
            {staff.map((member) => (
              <tr key={member.id}>
                <td className="px-4 py-3">
                  <p className="font-semibold text-ink">{member.displayName}</p>
                  <p className="text-xs text-muted">
                    {member.email} · {member.emailVerified ? "Verified" : "Awaiting set-password"}
                  </p>
                </td>
                <td className="px-4 py-3">
                  {member.gender === "FEMALE" ? "Female" : member.gender === "MALE" ? "Male" : "Not set"}
                </td>
                <td className="px-4 py-3">{member.serviceIds.length}</td>
                <td className="px-4 py-3">
                  <ToggleAction
                    label={member.isActive ? `Deactivate ${member.displayName}` : `Activate ${member.displayName}`}
                    checked={member.isActive}
                    action={setStaffActiveAction}
                    hidden={{ id: member.id }}
                  />
                </td>
                <td className="px-4 py-3">
                  <div className="flex items-center justify-end gap-1">
                    <EditButton label={`Edit ${member.displayName}`} onEdit={() => setEditing(member)} />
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
        title={isNew ? "New therapist" : `Edit ${editingRow?.displayName ?? "therapist"}`}
      >
        {isNew ? (
          <ActionForm
            action={createStaffAction}
            submitLabel="Create therapist and send set-password email"
            onCancel={() => setEditing(null)}
            onSuccess={() => setEditing(null)}
          >
            {(fieldErrors) => (
              <>
                <div className="grid gap-4 sm:grid-cols-2">
                  <TextField name="firstName" label="First name" required error={fieldErrors.firstName} />
                  <TextField name="lastName" label="Last name" required error={fieldErrors.lastName} />
                  <TextField name="displayName" label="Display name (shown to clients)" required error={fieldErrors.displayName} />
                  <TextField name="email" label="Email" type="email" required error={fieldErrors.email} />
                </div>
                <GenderSelect id="create-gender" error={fieldErrors.gender} />
                <p className="text-sm text-muted">
                  The therapist receives an email to set their own password. No password is created or shown here.
                </p>
              </>
            )}
          </ActionForm>
        ) : null}

        {editingRow ? (
          <div className="space-y-8">
            <ActionForm
              action={updateStaffAction}
              submitLabel="Save details"
              onCancel={() => setEditing(null)}
              onSuccess={() => setEditing(null)}
            >
              {(fieldErrors) => (
                <>
                  <input type="hidden" name="id" value={editingRow.id} />
                  <TextField
                    name="displayName"
                    label="Display name"
                    required
                    defaultValue={editingRow.displayName}
                    error={fieldErrors.displayName}
                  />
                  <GenderSelect id={`gender-${editingRow.id}`} defaultValue={editingRow.gender ?? ""} error={fieldErrors.gender} />
                </>
              )}
            </ActionForm>

            <section className="border-t border-line pt-5">
              <h3 className="font-semibold text-ink">Services offered</h3>
              <p className="mt-1 text-sm text-muted">This assignment is also editable from a service&apos;s edit dialog.</p>
              <div className="mt-4">
                <ActionForm
                  action={saveStaffServicesAction}
                  submitLabel="Save service assignments"
                  onSuccess={() => setEditing(null)}
                >
                  {() => (
                    <>
                      <input type="hidden" name="staffId" value={editingRow.id} />
                      {services.length === 0 ? <p className="text-sm text-muted">Create a service first.</p> : null}
                      <fieldset className="grid gap-2 sm:grid-cols-2">
                        <legend className="sr-only">Services for {editingRow.displayName}</legend>
                        {services.map((service) => (
                          <label key={service.id} className="flex items-center gap-2 text-sm text-ink">
                            <input
                              type="checkbox"
                              name="serviceIds"
                              value={service.id}
                              defaultChecked={editingRow.serviceIds.includes(service.id)}
                              className="h-4 w-4 accent-olive"
                            />
                            {service.name}
                            {service.isActive ? null : <span className="text-xs text-muted">(inactive)</span>}
                          </label>
                        ))}
                      </fieldset>
                    </>
                  )}
                </ActionForm>
              </div>
            </section>
          </div>
        ) : null}
      </Modal>

      <Modal open={addingSelf} onClose={() => setAddingSelf(false)} title="Add my therapist profile">
        <ActionForm
          action={addSelfTherapistAction}
          submitLabel="Create my therapist profile"
          onCancel={() => setAddingSelf(false)}
          onSuccess={() => setAddingSelf(false)}
        >
          {(fieldErrors) => (
            <>
              <TextField
                name="displayName"
                label="Display name (shown to clients)"
                required
                defaultValue={defaultDisplayName}
                error={fieldErrors.displayName}
              />
              <GenderSelect id="self-gender" error={fieldErrors.gender} />
              <p className="text-sm text-muted">
                This keeps your Admin access and adds a therapist profile to your own account. No email or password change is needed.
              </p>
            </>
          )}
        </ActionForm>
      </Modal>
    </div>
  );
}

function GenderSelect({ id, defaultValue, error }: { id: string; defaultValue?: string; error?: string }) {
  return (
    <div>
      <label htmlFor={id} className={labelClass}>
        Gender (used for client preference)
      </label>
      <select id={id} name="gender" required defaultValue={defaultValue ?? ""} className={inputClass}>
        <option value="" disabled>Choose</option>
        <option value="FEMALE">Female</option>
        <option value="MALE">Male</option>
      </select>
      {error ? <p role="alert" className="mt-1.5 text-sm text-red-700">{error}</p> : null}
    </div>
  );
}
