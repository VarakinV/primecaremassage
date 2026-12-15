import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";

import { ClientBookings } from "@/components/booking/client-bookings";
import { requireAuth } from "@/lib/modules/auth/guards";
import { listClientBookings } from "@/lib/modules/booking/bookings";
import { formatInstantInTimeZone } from "@/lib/modules/booking/clinic-time";
import { getClinicSettings } from "@/lib/modules/clinic/clinic-config";
import { prisma } from "@/lib/db/prisma";

export const metadata: Metadata = {
  title: "My account",
  robots: { index: false, follow: false },
};

function cancellationWindowOpen(startsAt: Date, cutoffHours: number) {
  return Date.now() < startsAt.getTime() - cutoffHours * 60 * 60 * 1000;
}

export default function AccountPage() {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Loading your account…</p>}>
      <AccountData />
    </Suspense>
  );
}

async function AccountData() {
  await connection();
  const context = await requireAuth("/account");
  const [profile, settings] = await Promise.all([
    prisma.clientProfile.findUnique({ where: { userId: context.user.id }, select: { id: true } }),
    getClinicSettings(),
  ]);
  const bookings = profile ? await listClientBookings(profile.id) : [];

  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold text-ink">My account</h1>
          <p className="mt-1 text-sm text-muted">Your appointments and details with PrimeCare Massage Therapy.</p>
        </div>
        <Link href="/book" className="rounded-full bg-olive px-5 py-2.5 text-sm font-semibold text-white hover:bg-olive-dark">
          Book an appointment
        </Link>
      </div>

      {!profile ? (
        <p className="mt-6 rounded-xl border border-line bg-white p-5 text-sm text-muted">
          Your account does not have a client profile yet. You can still book an appointment online.
        </p>
      ) : null}

      <div className="mt-7">
        <ClientBookings
          bookings={bookings.map((booking) => ({
            id: booking.id,
            bookingNumber: booking.bookingNumber,
            status: booking.status,
            startsAtLabel: formatInstantInTimeZone(booking.startsAt, settings.timezone),
            serviceName: booking.serviceNameSnapshot,
            staffName: booking.staffNameSnapshot,
            totalCad: booking.totalCad.toString(),
            canCancel: booking.status === "CONFIRMED" && cancellationWindowOpen(booking.startsAt, settings.cancellationCutoffHours),
          }))}
        />
      </div>
    </div>
  );
}
