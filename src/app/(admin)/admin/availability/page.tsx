import { Suspense } from "react";

import { AvailabilityManager } from "@/components/admin/availability-manager";
import { requireRole } from "@/lib/modules/auth/guards";
import { getClinicSettings, listOperatingHours } from "@/lib/modules/clinic/clinic-config";

export const metadata = {
  title: "Availability",
  robots: { index: false, follow: false },
};

export default function AdminAvailabilityPage() {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Loading clinic availability…</p>}>
      <AvailabilityData />
    </Suspense>
  );
}

async function AvailabilityData() {
  await requireRole(["ADMIN"], "/admin/availability");
  const [settings, windows] = await Promise.all([getClinicSettings(), listOperatingHours()]);

  return (
    <AvailabilityManager
      settings={{
        timezone: settings.timezone,
        leadTimeHours: settings.leadTimeHours,
        advanceWindowDays: settings.advanceWindowDays,
        slotIntervalMinutes: settings.slotIntervalMinutes,
        cancellationCutoffHours: settings.cancellationCutoffHours,
        manageLinkExpiryMode: settings.manageLinkExpiryMode,
        manageLinkExpiryDays: settings.manageLinkExpiryDays,
        onlineBookingEnabled: settings.onlineBookingEnabled,
        enableServiceFirst: settings.enableServiceFirst,
        enablePractitionerFirst: settings.enablePractitionerFirst,
        defaultBookingJourney: settings.defaultBookingJourney,
      }}
      windows={windows.map((window) => ({
        dayOfWeek: window.dayOfWeek,
        startMinute: window.startMinute,
        endMinute: window.endMinute,
      }))}
    />
  );
}
