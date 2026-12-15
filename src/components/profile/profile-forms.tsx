"use client";

import { useRouter } from "next/navigation";

import { changePasswordAction, updateProfileAction } from "@/app/my-profile/actions";
import { ActionForm, TextField } from "@/components/admin/admin-forms";

import { AvatarUploader } from "./avatar-uploader";

export function ProfileForms({
  user,
  avatarUrl,
}: {
  user: { name: string; firstName: string | null; lastName: string | null; phone: string | null; email: string };
  avatarUrl: string | null;
}) {
  const router = useRouter();

  return (
    <div className="space-y-6">
      <AvatarUploader avatarUrl={avatarUrl} name={user.name} />

      <section aria-labelledby="profile-info" className="rounded-2xl border border-line bg-white p-6">
        <h2 id="profile-info" className="font-display text-lg font-semibold text-ink">
          Profile information
        </h2>
        <p className="mt-1 text-sm text-muted">These details are used on your bookings and account.</p>
        <div className="mt-5">
          <ActionForm action={updateProfileAction} submitLabel="Save changes" onSuccess={() => router.refresh()}>
            {(fieldErrors) => (
              <>
                <div className="grid gap-4 sm:grid-cols-2">
                  <TextField
                    name="firstName"
                    label="First name"
                    required
                    autoComplete="given-name"
                    defaultValue={user.firstName ?? ""}
                    error={fieldErrors.firstName}
                  />
                  <TextField
                    name="lastName"
                    label="Last name"
                    required
                    autoComplete="family-name"
                    defaultValue={user.lastName ?? ""}
                    error={fieldErrors.lastName}
                  />
                </div>
                <TextField
                  name="phone"
                  label="Phone"
                  type="tel"
                  autoComplete="tel"
                  defaultValue={user.phone ?? ""}
                  error={fieldErrors.phone}
                  hint="Used to contact you about appointments."
                />
                <div>
                  <p className="text-sm font-medium text-ink">Email</p>
                  <p className="mt-1 text-sm text-muted">{user.email}</p>
                  <p className="mt-1 text-xs text-muted">Changing your email is not available yet.</p>
                </div>
              </>
            )}
          </ActionForm>
        </div>
      </section>

      <section aria-labelledby="change-password" className="rounded-2xl border border-line bg-white p-6">
        <h2 id="change-password" className="font-display text-lg font-semibold text-ink">
          Change password
        </h2>
        <p className="mt-1 text-sm text-muted">
          You will stay signed in on this device; all other sessions are signed out.
        </p>
        <div className="mt-5">
          <ActionForm action={changePasswordAction} submitLabel="Update password">
            {(fieldErrors) => (
              <>
                <TextField
                  name="currentPassword"
                  label="Current password"
                  type="password"
                  required
                  autoComplete="current-password"
                  error={fieldErrors.currentPassword}
                />
                <div className="grid gap-4 sm:grid-cols-2">
                  <TextField
                    name="newPassword"
                    label="New password"
                    type="password"
                    required
                    autoComplete="new-password"
                    error={fieldErrors.newPassword}
                    hint="At least 12 characters with a letter and a number."
                  />
                  <TextField
                    name="confirm"
                    label="Confirm new password"
                    type="password"
                    required
                    autoComplete="new-password"
                    error={fieldErrors.confirm}
                  />
                </div>
              </>
            )}
          </ActionForm>
        </div>
      </section>
    </div>
  );
}
