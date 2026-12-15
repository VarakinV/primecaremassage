import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";

import { GuestBookingManager } from "@/components/booking/guest-booking-manager";
import { getGuestBookingByToken } from "@/lib/modules/booking/bookings";
import { formatInstantInTimeZone } from "@/lib/modules/booking/clinic-time";
import { getClinicSettings } from "@/lib/modules/clinic/clinic-config";

export const metadata: Metadata = {
  title: "Manage booking",
  robots: { index: false, follow: false },
};

export const instant = false;

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function cancellationWindowOpen(startsAt: Date, cutoffHours: number) {
  return Date.now() < startsAt.getTime() - cutoffHours * 60 * 60 * 1000;
}

export default function ManageBookingPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense fallback={<p className="mx-auto max-w-2xl px-5 pt-28 pb-12 text-sm text-muted">Loading booking…</p>}>
      <ManageBookingData searchParams={searchParams} />
    </Suspense>
  );
}

async function ManageBookingData({ searchParams }: { searchParams: SearchParams }) {
  await connection();
  const params = await searchParams;
  const rawToken = params.token;
  const token = Array.isArray(rawToken) ? rawToken[0] : rawToken;
  const [booking, settings] = await Promise.all([
    token ? getGuestBookingByToken(token) : null,
    getClinicSettings(),
  ]);

  return (
    <div className="mx-auto max-w-2xl px-5 pt-28 pb-14 sm:px-8 sm:pt-32">
      <Link href="/" className="text-sm font-semibold text-olive underline-offset-4 hover:underline">PrimeCare Massage Therapy</Link>
      {booking && token ? (
        <div className="mt-6">
          <GuestBookingManager
            token={token}
            canCancel={booking.status === "CONFIRMED" && cancellationWindowOpen(booking.startsAt, settings.cancellationCutoffHours)}
            booking={{
              bookingNumber: booking.bookingNumber,
              status: booking.status,
              startsAt: booking.startsAt.toISOString(),
              startsAtLabel: formatInstantInTimeZone(booking.startsAt, settings.timezone),
              endsAt: booking.endsAt.toISOString(),
              endsAtLabel: formatInstantInTimeZone(booking.endsAt, settings.timezone),
              serviceName: booking.serviceNameSnapshot,
              staffName: booking.staffNameSnapshot,
              durationMinutes: booking.durationMinutesSnapshot,
              subtotalCad: booking.subtotalCad.toString(),
              taxTotalCad: booking.taxTotalCad.toString(),
              totalCad: booking.totalCad.toString(),
              taxes: booking.taxSnapshots.map((tax) => ({
                name: tax.name,
                ratePercent: tax.ratePercent.toString(),
                amountCad: tax.amountCad.toString(),
              })),
              cancelCutoffHours: settings.cancellationCutoffHours,
            }}
          />
        </div>
      ) : (
        <div className="mt-6 rounded-2xl border border-line bg-white p-6">
          <h1 className="font-display text-xl font-semibold text-ink">Manage link unavailable</h1>
          <p className="mt-2 text-sm text-muted">
            This link is invalid or has expired. If you need help, call the clinic or book another appointment.
          </p>
          <Link href="/book" className="mt-5 inline-flex rounded-full bg-olive px-5 py-2.5 text-sm font-semibold text-white hover:bg-olive-dark">
            Book an appointment
          </Link>
        </div>
      )}
    </div>
  );
}
