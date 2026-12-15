import { Suspense } from "react";

import { StaffEditors } from "@/components/admin/staff-editors";
import { requireRole } from "@/lib/modules/auth/guards";
import { listServices } from "@/lib/modules/catalog/catalog";
import { listStaff } from "@/lib/modules/staff/staff";

export const metadata = {
  title: "Therapists",
  robots: { index: false, follow: false },
};

export default function AdminStaffPage() {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Loading therapists…</p>}>
      <StaffData />
    </Suspense>
  );
}

async function StaffData() {
  const context = await requireRole(["ADMIN"], "/admin/staff");
  const [staff, services] = await Promise.all([listStaff(), listServices()]);
  const hasSelfProfile = staff.some((member) => member.userId === context.user.id);

  return (
    <StaffEditors
      canAddSelfProfile={!hasSelfProfile}
      defaultDisplayName={context.user.name}
      services={services.map((service) => ({ id: service.id, name: service.name, isActive: service.isActive }))}
      staff={staff.map((member) => ({
        id: member.id,
        displayName: member.displayName,
        email: member.user.email,
        emailVerified: member.user.emailVerified,
        isActive: member.isActive,
        gender: member.gender,
        serviceIds: member.services.map((row) => row.serviceId),
      }))}
    />
  );
}
