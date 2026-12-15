import { Suspense } from "react";
import { connection } from "next/server";

import { StaffAvailabilityEditor } from "@/components/staff/availability-editor";
import { StaffBlackoutsManager } from "@/components/staff/blackouts-manager";
import { StaffNoProfile } from "@/components/staff/staff-no-profile";
import { requireRole } from "@/lib/modules/auth/guards";
import {
  getStaffProfileForUser,
  listStaffAvailability,
  listStaffBlackouts,
} from "@/lib/modules/staff/staff-portal";

export default function StaffAvailabilityPage() {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Loading availability…</p>}>
      <StaffAvailabilityData />
    </Suspense>
  );
}

function minuteLabel(minute: number) {
  if (minute >= 1440) return "24:00";
  const hours = Math.floor(minute / 60).toString().padStart(2, "0");
  const minutes = (minute % 60).toString().padStart(2, "0");
  return `${hours}:${minutes}`;
}

function dateLabel(date: Date) {
  return new Intl.DateTimeFormat("en-CA", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

function blackoutWhenLabel(blackout: {
  startDate: Date;
  startMinute: number;
  endDate: Date;
  endMinute: number;
}) {
  const sameDay = blackout.startDate.getTime() === blackout.endDate.getTime();
  if (sameDay && blackout.startMinute === 0 && blackout.endMinute >= 1440) {
    return `${dateLabel(blackout.startDate)} (all day)`;
  }
  if (sameDay) {
    return `${dateLabel(blackout.startDate)} · ${minuteLabel(blackout.startMinute)}–${minuteLabel(blackout.endMinute)}`;
  }
  return `${dateLabel(blackout.startDate)} ${minuteLabel(blackout.startMinute)} – ${dateLabel(blackout.endDate)} ${minuteLabel(blackout.endMinute)}`;
}

async function StaffAvailabilityData() {
  await connection();
  const context = await requireRole(["STAFF", "ADMIN"], "/staff");
  const staff = await getStaffProfileForUser(context.user.id);
  if (!staff) return <StaffNoProfile />;

  const [availability, blackouts] = await Promise.all([
    listStaffAvailability(staff.id),
    listStaffBlackouts(staff.id),
  ]);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="font-display text-2xl font-semibold text-ink">My availability</h1>
        <p className="mt-1 text-sm text-muted">
          Control when clients can book with you. Clinic opening hours and the online booking window still apply.
        </p>
      </div>

      <StaffAvailabilityEditor
        initial={availability.map((window) => ({
          dayOfWeek: window.dayOfWeek,
          startMinute: window.startMinute,
          endMinute: window.endMinute,
        }))}
      />

      <StaffBlackoutsManager
        blackouts={blackouts.map((blackout) => ({
          id: blackout.id,
          name: blackout.name,
          isActive: blackout.isActive,
          whenLabel: blackoutWhenLabel(blackout),
        }))}
      />
    </div>
  );
}
