import { Suspense } from "react";
import { connection } from "next/server";

import { StaffNoProfile } from "@/components/staff/staff-no-profile";
import { requireRole } from "@/lib/modules/auth/guards";
import { getStaffProfileForUser } from "@/lib/modules/staff/staff-portal";

export default function StaffProfilePage() {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Loading profile…</p>}>
      <StaffProfileData />
    </Suspense>
  );
}

async function StaffProfileData() {
  await connection();
  const context = await requireRole(["STAFF", "ADMIN"], "/staff");
  const staff = await getStaffProfileForUser(context.user.id);
  if (!staff) return <StaffNoProfile />;

  const services = staff.services
    .map((assignment) => assignment.service)
    .sort((left, right) => left.name.localeCompare(right.name));

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <div>
        <h1 className="font-display text-2xl font-semibold text-ink">My profile</h1>
        <p className="mt-1 text-sm text-muted">Your therapist details and the services you are assigned to.</p>
      </div>

      <div className="rounded-2xl border border-line bg-white p-6">
        <dl className="divide-y divide-line text-sm">
          <Row label="Display name" value={staff.displayName} />
          <Row label="Account email" value={staff.user.email} />
          <Row label="Practitioner preference" value={staff.gender ? staff.gender.toLowerCase() : "Not set"} />
        </dl>
        <p className="mt-4 rounded-xl bg-cream px-4 py-3 text-xs text-muted">
          Your name, gender, and role are managed by the clinic administrator. Ask the office to make changes.
        </p>
      </div>

      <div className="rounded-2xl border border-line bg-white p-6">
        <h2 className="font-display text-lg font-semibold text-ink">Assigned services</h2>
        {services.length === 0 ? (
          <p className="mt-3 text-sm text-muted">No services assigned yet. Ask an administrator to assign services to you.</p>
        ) : (
          <ul className="mt-3 flex flex-wrap gap-2">
            {services.map((service) => (
              <li
                key={service.id}
                className={`rounded-full px-3 py-1.5 text-sm font-medium ${
                  service.isActive ? "bg-sage text-olive" : "bg-stone-100 text-muted"
                }`}
              >
                {service.name}
                {service.isActive ? "" : " (inactive)"}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4 py-3">
      <dt className="text-muted">{label}</dt>
      <dd className="text-right font-medium text-ink">{value}</dd>
    </div>
  );
}
