import { Suspense } from "react";
import { connection } from "next/server";

import { StaffCalendarCard } from "@/components/staff/calendar-card";
import { StaffNoProfile } from "@/components/staff/staff-no-profile";
import { requireRole } from "@/lib/modules/auth/guards";
import { formatInstantInTimeZone } from "@/lib/modules/booking/clinic-time";
import { getClinicSettings } from "@/lib/modules/clinic/clinic-config";
import { isGoogleCalendarConfigured } from "@/lib/modules/integrations/google/crypto";
import { getStaffCalendarStatus, getStaffProfileForUser } from "@/lib/modules/staff/staff-portal";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const errorMessages: Record<string, string> = {
  not_configured: "Google Calendar is not configured on this deployment yet.",
  denied: "Google Calendar access was cancelled. Nothing was changed.",
  state: "The Google sign-in could not be verified. Please try connecting again.",
  exchange: "Google did not complete the connection. Please try again.",
  connect: "Could not start the Google connection. Please try again.",
};

function first(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export default function StaffCalendarPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Loading calendar connection…</p>}>
      <StaffCalendarData searchParams={searchParams} />
    </Suspense>
  );
}

async function StaffCalendarData({ searchParams }: { searchParams: SearchParams }) {
  await connection();
  const context = await requireRole(["STAFF", "ADMIN"], "/staff");
  const staff = await getStaffProfileForUser(context.user.id);
  if (!staff) return <StaffNoProfile />;

  const params = await searchParams;
  const connected = first(params.connected) === "1";
  const errorKey = first(params.error);

  const [integration, settings] = await Promise.all([
    getStaffCalendarStatus(staff.id),
    getClinicSettings(),
  ]);

  const notice = connected
    ? { tone: "success" as const, message: "Google Calendar connected. Your busy times will now block online booking." }
    : errorKey
      ? { tone: "error" as const, message: errorMessages[errorKey] ?? "The Google connection failed. Please try again." }
      : null;

  const scopeHasEvents = Boolean(
    integration?.scope?.split(" ").includes("https://www.googleapis.com/auth/calendar.events"),
  );

  return (
    <StaffCalendarCard
      configured={isGoogleCalendarConfigured()}
      notice={notice}
      scopeHasEvents={scopeHasEvents}
      integration={
        integration
          ? {
              status: integration.status,
              accountEmail: integration.accountEmail,
              lastSyncedLabel: integration.lastSyncedAt
                ? formatInstantInTimeZone(integration.lastSyncedAt, settings.timezone)
                : null,
              lastError: integration.lastError,
            }
          : null
      }
    />
  );
}
