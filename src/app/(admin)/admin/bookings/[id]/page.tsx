import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { z } from "zod";

import { BookingDetailsManager } from "@/components/admin/booking-details-manager";
import { requireRole } from "@/lib/modules/auth/guards";
import { getAdminBooking } from "@/lib/modules/booking/bookings";
import { formatInstantInTimeZone } from "@/lib/modules/booking/clinic-time";
import { getClinicSettings } from "@/lib/modules/clinic/clinic-config";
import { listStaff } from "@/lib/modules/staff/staff";

export const metadata: Metadata = {
  title: "Booking details",
  robots: { index: false, follow: false },
};

type PageParams = Promise<{ id: string }>;

export default function AdminBookingDetailsPage({ params }: { params: PageParams }) {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Loading booking details…</p>}>
      <BookingData params={params} />
    </Suspense>
  );
}

async function BookingData({ params }: { params: PageParams }) {
  await requireRole(["ADMIN"], "/admin/bookings");
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();

  const [booking, settings, staff] = await Promise.all([
    getAdminBooking(id),
    getClinicSettings(),
    listStaff(),
  ]);
  if (!booking) notFound();

  const eligibleStaff = staff
    .filter((member) => member.isActive && member.services.some((row) => row.serviceId === booking.serviceId))
    .filter((member) => booking.genderPreference === "ANY" || member.gender === booking.genderPreference)
    .map((member) => ({ id: member.id, displayName: member.displayName }));

  return (
    <BookingDetailsManager
      staff={eligibleStaff}
      booking={{
        id: booking.id,
        bookingNumber: booking.bookingNumber,
        status: booking.status,
        startsAt: booking.startsAt.toISOString(),
        startsAtLabel: formatInstantInTimeZone(booking.startsAt, settings.timezone),
        endsAt: booking.endsAt.toISOString(),
        endsAtLabel: formatInstantInTimeZone(booking.endsAt, settings.timezone),
        clientNameSnapshot: booking.clientNameSnapshot,
        clientEmailSnapshot: booking.clientEmailSnapshot,
        clientPhoneSnapshot: booking.clientPhoneSnapshot,
        serviceNameSnapshot: booking.serviceNameSnapshot,
        staffNameSnapshot: booking.staffNameSnapshot,
        clientFirstName: booking.clientProfile.firstName,
        clientLastName: booking.clientProfile.lastName,
        clientEmail: booking.clientProfile.email,
        clientPhone: booking.clientProfile.phone,
        serviceId: booking.serviceId,
        staffId: booking.staffId,
        subtotalCad: booking.subtotalCad.toString(),
        taxTotalCad: booking.taxTotalCad.toString(),
        totalCad: booking.totalCad.toString(),
        cancellationReason: booking.cancellationReason,
        cancelledAt: booking.cancelledAt?.toISOString() ?? null,
        cancelledAtLabel: booking.cancelledAt ? formatInstantInTimeZone(booking.cancelledAt, settings.timezone) : null,
        taxes: booking.taxSnapshots.map((tax) => ({
          name: tax.name,
          ratePercent: tax.ratePercent.toString(),
          amountCad: tax.amountCad.toString(),
        })),
        history: booking.statusHistory.map((event) => ({
          previousStatus: event.previousStatus,
          newStatus: event.newStatus,
          reason: event.reason,
          createdAt: event.createdAt.toISOString(),
          createdAtLabel: formatInstantInTimeZone(event.createdAt, settings.timezone),
          changedByName: event.changedBy?.name ?? null,
        })),
        notifications: booking.notifications.map((notification) => ({
          type: notification.type,
          status: notification.status,
          recipientEmail: notification.recipientEmail,
          sentAt: notification.sentAt?.toISOString() ?? null,
          lastErrorCode: notification.lastErrorCode,
        })),
      }}
    />
  );
}
