import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { connection } from "next/server";
import { z } from "zod";

import { StaffNoProfile } from "@/components/staff/staff-no-profile";
import { requireRole } from "@/lib/modules/auth/guards";
import { formatInstantInTimeZone } from "@/lib/modules/booking/clinic-time";
import { getClinicSettings } from "@/lib/modules/clinic/clinic-config";
import { getStaffBooking, getStaffProfileForUser } from "@/lib/modules/staff/staff-portal";

type PageParams = Promise<{ id: string }>;

export default function StaffBookingDetailPage({ params }: { params: PageParams }) {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Loading appointment…</p>}>
      <StaffBookingData params={params} />
    </Suspense>
  );
}

async function StaffBookingData({ params }: { params: PageParams }) {
  await connection();
  const context = await requireRole(["STAFF", "ADMIN"], "/staff");
  const staff = await getStaffProfileForUser(context.user.id);
  if (!staff) return <StaffNoProfile />;

  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();

  const [booking, settings] = await Promise.all([getStaffBooking(staff.id, id), getClinicSettings()]);
  if (!booking) notFound();

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <Link href="/staff/bookings" className="text-sm font-semibold text-olive underline-offset-4 hover:underline">
        ← Back to my bookings
      </Link>

      <div className="rounded-2xl border border-line bg-white p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="font-display text-xl font-semibold text-ink">{booking.serviceNameSnapshot}</h1>
            <p className="mt-1 text-sm text-muted">Booking {booking.bookingNumber}</p>
          </div>
          <span className="rounded-full bg-sage px-2.5 py-1 text-xs font-semibold text-olive">{booking.status}</span>
        </div>

        <dl className="mt-5 divide-y divide-line text-sm">
          <Row label="Client" value={booking.clientNameSnapshot} />
          <Row label="Date and time" value={formatInstantInTimeZone(booking.startsAt, settings.timezone)} />
          <Row label="Ends" value={formatInstantInTimeZone(booking.endsAt, settings.timezone)} />
          <Row label="Duration" value={`${booking.durationMinutesSnapshot} minutes`} />
          <Row label="Phone" value={booking.clientPhoneSnapshot ?? "—"} />
          <Row label="Email" value={booking.clientEmailSnapshot} />
        </dl>

        <p className="mt-5 rounded-xl bg-cream px-4 py-3 text-xs text-muted">
          Contact the clinic office if this appointment needs to change. Therapists cannot edit or reassign bookings.
        </p>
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
