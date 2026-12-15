import { Suspense } from "react";
import { connection } from "next/server";

import { AdminBookingCalendar } from "@/components/admin/booking-calendar";
import { AdminKpiCards } from "@/components/admin/kpi-cards";
import { requireRole } from "@/lib/modules/auth/guards";
import { clinicLocalParts, formatTimeInTimeZone } from "@/lib/modules/booking/clinic-time";
import { listAdminBookings } from "@/lib/modules/booking/bookings";
import { computeAdminKpis } from "@/lib/modules/booking/kpis";
import { getClinicSettings, listOperatingHours } from "@/lib/modules/clinic/clinic-config";

export const metadata = {
  title: "Dashboard",
  robots: { index: false, follow: false },
};

export default function AdminPage() {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Loading calendar…</p>}>
      <DashboardData />
    </Suspense>
  );
}

async function DashboardData() {
  await connection();
  await requireRole(["ADMIN"], "/admin");

  const [settings, hours, bookings] = await Promise.all([
    getClinicSettings(),
    listOperatingHours(),
    listAdminBookings(),
  ]);

  const today = clinicLocalParts(new Date(), settings.timezone).date;
  const starts = hours.map((window) => window.startMinute);
  const ends = hours.map((window) => window.endMinute);
  const dayStartMinute = starts.length > 0 ? Math.min(...starts) : 8 * 60;
  const dayEndMinute = ends.length > 0 ? Math.max(...ends) : 18 * 60;
  const kpis = computeAdminKpis(bookings, settings.timezone);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl font-semibold text-ink">Dashboard</h1>
        <p className="mt-1 text-sm text-muted">
          Appointments at a glance. Click an appointment to open it, or add a manual booking.
        </p>
      </div>

      {/* KPI widgets will be added here. */}

      <AdminBookingCalendar
        today={today}
        dayStartMinute={dayStartMinute}
        dayEndMinute={dayEndMinute}
        bookings={bookings.map((booking) => {
          const local = clinicLocalParts(booking.startsAt, settings.timezone);
          const endLocal = clinicLocalParts(booking.endsAt, settings.timezone);
          return {
            id: booking.id,
            localDate: local.date,
            startMinute: local.minuteOfDay,
            endMinute: endLocal.date === local.date ? endLocal.minuteOfDay : 1440,
            timeLabel: formatTimeInTimeZone(booking.startsAt, settings.timezone),
            clientName: booking.clientNameSnapshot,
            serviceName: booking.serviceNameSnapshot,
            staffName: booking.staffNameSnapshot,
            status: booking.status,
          };
        })}
      />

      {kpis ? <AdminKpiCards data={kpis} /> : null}
    </div>
  );
}
