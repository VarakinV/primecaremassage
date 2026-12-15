import { Suspense } from "react";

import { BookingsManager } from "@/components/admin/bookings-manager";
import { requireRole } from "@/lib/modules/auth/guards";
import { listBookableServices } from "@/lib/modules/booking/availability";
import { clinicLocalParts, dateOnlyAfterDay, formatInstantInTimeZone } from "@/lib/modules/booking/clinic-time";
import { listAdminBookings } from "@/lib/modules/booking/bookings";
import { getClinicSettings, listOperatingHours } from "@/lib/modules/clinic/clinic-config";
import { listClients } from "@/lib/modules/clients/clients";

export const metadata = {
  title: "Bookings",
  robots: { index: false, follow: false },
};

export default function AdminBookingsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Loading bookings…</p>}>
      <BookingsData searchParams={searchParams} />
    </Suspense>
  );
}

async function BookingsData({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireRole(["ADMIN"], "/admin/bookings");
  const params = await searchParams;
  const initialCreate = (Array.isArray(params.new) ? params.new[0] : params.new) === "1";
  const [settings, hours, bookings, clients, services] = await Promise.all([
    getClinicSettings(),
    listOperatingHours(),
    listAdminBookings(),
    listClients(),
    listBookableServices(),
  ]);
  const today = clinicLocalParts(new Date(), settings.timezone).date;
  const maxDate = settings.advanceWindowDays ? dateOnlyAfterDay(today, settings.advanceWindowDays) : dateOnlyAfterDay(today, 365);

  return (
    <BookingsManager
      initialCreate={initialCreate}
      timezone={settings.timezone}
      minDate={today}
      maxDate={maxDate}
      bookingConfigured={settings.leadTimeHours !== null && settings.advanceWindowDays !== null && hours.length > 0}
      bookings={bookings.map((booking) => ({
        id: booking.id,
        bookingNumber: booking.bookingNumber,
        startsAt: booking.startsAt.toISOString(),
        startsAtLabel: formatInstantInTimeZone(booking.startsAt, settings.timezone),
        serviceName: booking.serviceNameSnapshot,
        clientName: booking.clientNameSnapshot,
        clientEmail: booking.clientEmailSnapshot,
        clientPhone: booking.clientPhoneSnapshot,
        staffName: booking.staffNameSnapshot,
        status: booking.status,
        totalCad: booking.totalCad.toString(),
      }))}
      clients={clients
        .filter((client) => client.isActive)
        .map((client) => ({
          id: client.id,
          name: `${client.firstName} ${client.lastName}`,
          email: client.email,
        }))}
      services={services.map((service) => ({
        id: service.id,
        name: service.name,
        durationMinutes: service.durationMinutes,
        priceCad: service.priceCad.toString(),
        durations: service.durations.map((duration) => ({
          id: duration.id,
          durationMinutes: duration.durationMinutes,
          priceCad: duration.priceCad.toString(),
        })),
        therapists: service.staff.map((assignment) => ({
          id: assignment.staff.id,
          displayName: assignment.staff.displayName,
          gender: assignment.staff.gender,
        })),
      }))}
    />
  );
}
