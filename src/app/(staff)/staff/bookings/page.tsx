import { Suspense } from "react";
import { connection } from "next/server";

import { StaffBookingsTable } from "@/components/staff/bookings-table";
import { StaffNoProfile } from "@/components/staff/staff-no-profile";
import { requireRole } from "@/lib/modules/auth/guards";
import { formatInstantInTimeZone } from "@/lib/modules/booking/clinic-time";
import { getClinicSettings } from "@/lib/modules/clinic/clinic-config";
import {
  currentTimestampMs,
  getStaffProfileForUser,
  listStaffBookings,
} from "@/lib/modules/staff/staff-portal";

export default function StaffBookingsPage() {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Loading bookings…</p>}>
      <StaffBookingsData />
    </Suspense>
  );
}

async function StaffBookingsData() {
  await connection();
  const context = await requireRole(["STAFF", "ADMIN"], "/staff");
  const staff = await getStaffProfileForUser(context.user.id);
  if (!staff) return <StaffNoProfile />;

  const [bookings, settings] = await Promise.all([listStaffBookings(staff.id), getClinicSettings()]);
  const nowMs = currentTimestampMs();

  return (
    <StaffBookingsTable
      nowMs={nowMs}
      bookings={bookings.map((booking) => ({
        id: booking.id,
        bookingNumber: booking.bookingNumber,
        status: booking.status,
        startsAtIso: booking.startsAt.toISOString(),
        startsAtLabel: formatInstantInTimeZone(booking.startsAt, settings.timezone),
        durationMinutes: booking.durationMinutesSnapshot,
        serviceName: booking.serviceNameSnapshot,
        clientName: booking.clientNameSnapshot,
        clientEmail: booking.clientEmailSnapshot,
      }))}
    />
  );
}
