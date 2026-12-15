import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";

import { BookingWizard } from "@/components/booking/booking-wizard";
import { Container } from "@/components/ui/container";
import { getAuthContext } from "@/lib/modules/auth/guards";
import { clinicLocalParts, dateOnlyAfterDay } from "@/lib/modules/booking/clinic-time";
import { listBookableServices } from "@/lib/modules/booking/availability";
import { getClinicSettings, listOperatingHours, listTaxes } from "@/lib/modules/clinic/clinic-config";
import { prisma } from "@/lib/db/prisma";

export const metadata: Metadata = {
  title: "Book an appointment",
  description: "Choose a massage service and appointment time.",
  robots: { index: false, follow: false },
};

export const instant = false;

export default function BookPage() {
  return (
    <Suspense fallback={<BookPageLoading />}>
      <BookData />
    </Suspense>
  );
}

function BookPageLoading() {
  return (
    <Container className="pt-28 pb-14 sm:pt-32">
      <div role="status" aria-live="polite">
        <span className="sr-only">Loading booking options…</span>
        <div aria-hidden className="animate-pulse">
          <div className="h-3 w-28 rounded bg-stone-200" />
          <div className="mt-3 h-8 w-72 max-w-full rounded bg-stone-200" />
          <div className="mt-3 h-4 w-full max-w-xl rounded bg-stone-200/80" />
          <div className="mt-2 h-4 w-2/3 max-w-md rounded bg-stone-200/80" />

          <div className="mx-auto mt-8 max-w-3xl rounded-2xl border border-line bg-white p-5 sm:p-6">
            <div className="h-5 w-56 rounded bg-stone-200" />
            <div className="mt-4 space-y-3">
              {[0, 1].map((index) => (
                <div key={index} className="rounded-xl border border-line p-5">
                  <div className="flex items-center gap-2">
                    <div className="h-5 w-5 rounded-full bg-stone-200" />
                    <div className="h-4 w-40 rounded bg-stone-200" />
                  </div>
                  <div className="mt-3 h-3.5 w-full max-w-md rounded bg-stone-200/80" />
                  <div className="mt-2 h-3.5 w-2/3 rounded bg-stone-200/80" />
                  <div className="mt-4 h-10 w-full rounded-full bg-stone-200" />
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </Container>
  );
}

async function BookData() {
  await connection();
  const [settings, windows, services, taxes, context] = await Promise.all([
    getClinicSettings(),
    listOperatingHours(),
    listBookableServices(),
    listTaxes(),
    getAuthContext(),
  ]);

  let prefilledClient: { firstName: string; lastName: string; email: string; phone: string } | null = null;
  if (context) {
    const profile = await prisma.clientProfile.findUnique({
      where: { userId: context.user.id },
      select: { firstName: true, lastName: true, email: true, phone: true },
    });
    if (profile) {
      prefilledClient = {
        ...profile,
        phone: profile.phone ?? "",
      };
    } else {
      const parts = context.user.name.trim().split(/\s+/);
      prefilledClient = {
        firstName: context.user.firstName ?? parts[0] ?? "",
        lastName: context.user.lastName ?? parts.slice(1).join(" "),
        email: context.user.email,
        phone: context.user.phone ?? "",
      };
    }
  }

  const today = clinicLocalParts(new Date(), settings.timezone).date;
  const maxDate = settings.advanceWindowDays
    ? dateOnlyAfterDay(today, settings.advanceWindowDays)
    : dateOnlyAfterDay(today, 365);
  const bookingConfigured =
    settings.leadTimeHours !== null && settings.advanceWindowDays !== null && windows.length > 0;
  const siteKey = process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY ?? "";
  const onlineEnabled = settings.onlineBookingEnabled;
  const enableServiceFirst = settings.enableServiceFirst;
  const enablePractitionerFirst = settings.enablePractitionerFirst;
  const defaultJourney = settings.defaultBookingJourney;
  const taxRates = taxes
    .filter((tax) => tax.isActive)
    .map((tax) => ({ name: tax.name, ratePercent: tax.ratePercent.toString() }));

  return (
    <Container className="pt-28 pb-14 sm:pt-32">
      <div className="mb-8">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-olive">Online booking</p>
        <h1 className="font-display mt-2 text-3xl font-semibold tracking-tight text-ink">Book an appointment</h1>
        <p className="mt-2 max-w-2xl text-muted">
          Choose one service and a time. You can book without creating an account.
        </p>
      </div>
      {!onlineEnabled ? (
        <div className="mb-6 rounded-2xl border border-gold/40 bg-white px-5 py-4 text-sm text-ink">
          Online booking is currently unavailable. Please call the clinic to arrange an appointment.
        </div>
      ) : null}
      {onlineEnabled && !bookingConfigured ? (
        <div className="mb-6 rounded-2xl border border-gold/40 bg-white px-5 py-4 text-sm text-ink">
          Online booking is being set up. Please call the clinic to arrange an appointment.
        </div>
      ) : null}
      {onlineEnabled ? (
        <BookingWizard
          services={services.map((service) => ({
            id: service.id,
            name: service.name,
            categoryName: service.category?.name ?? null,
            description: service.description,
            durations: service.durations.map((duration) => ({
              id: duration.id,
              durationMinutes: duration.durationMinutes,
              priceCad: duration.priceCad.toString(),
            })),
            therapists: service.staff.map((assignment) => ({
              id: assignment.staff.id,
              displayName: assignment.staff.displayName,
              gender: assignment.staff.gender,
              avatarUrl: assignment.staff.user.avatarUpdatedAt
                ? `/api/avatar/${assignment.staff.userId}?v=${assignment.staff.user.avatarUpdatedAt.getTime()}`
                : null,
            })),
          }))}
          prefilledClient={prefilledClient}
          timezone={settings.timezone}
          minDate={today}
          maxDate={maxDate}
          bookingConfigured={bookingConfigured}
          recaptchaSiteKey={siteKey}
          enableServiceFirst={enableServiceFirst}
          enablePractitionerFirst={enablePractitionerFirst}
          defaultJourney={defaultJourney}
          taxRates={taxRates}
        />
      ) : null}
    </Container>
  );
}
