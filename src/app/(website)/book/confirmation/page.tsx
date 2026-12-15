import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { CalendarPlus, CheckCircle2, ChevronLeft, MapPin, Phone } from "lucide-react";

import { Container } from "@/components/ui/container";
import { getBookingByConfirmationToken } from "@/lib/modules/booking/bookings";
import { formatInTimeZone } from "@/lib/modules/booking/clinic-time";
import { getClinicSettings } from "@/lib/modules/clinic/clinic-config";
import { siteConfig } from "@/lib/site-config";

export const metadata: Metadata = {
  title: "Appointment confirmed",
  robots: { index: false, follow: false },
};

export const instant = false;

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function money(value: string) {
  return new Intl.NumberFormat("en-CA", { style: "currency", currency: "CAD" }).format(Number(value));
}

function googleCalendarUrl(input: {
  title: string;
  details: string;
  location: string;
  start: Date;
  end: Date;
  timeZone: string;
}) {
  // Encode the appointment as absolute UTC instants plus the clinic zone. The
  // `ctz` lets Google render it in the clinic's timezone; using UTC avoids any
  // dependence on the server's tzdata version (Alberta Time changed in 2026).
  const utcStamp = (date: Date) => date.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: input.title,
    dates: `${utcStamp(input.start)}/${utcStamp(input.end)}`,
    details: input.details,
    location: input.location,
    ctz: input.timeZone,
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

export default function BookingConfirmationPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense fallback={<ConfirmationLoading />}>
      <ConfirmationData searchParams={searchParams} />
    </Suspense>
  );
}

function ConfirmationLoading() {
  return (
    <Container className="pt-28 pb-14 sm:pt-32">
      <div className="mx-auto flex max-w-2xl items-center gap-3 text-sm text-muted" role="status" aria-live="polite">
        <span className="h-5 w-5 animate-spin rounded-full border-2 border-line border-t-olive" aria-hidden />
        Loading your confirmation…
      </div>
    </Container>
  );
}

async function ConfirmationData({ searchParams }: { searchParams: SearchParams }) {
  await connection();
  const params = await searchParams;
  const rawToken = params.token;
  const token = Array.isArray(rawToken) ? rawToken[0] : rawToken;

  const [booking, settings] = await Promise.all([
    token ? getBookingByConfirmationToken(token) : null,
    getClinicSettings(),
  ]);

  if (!booking) return <InvalidConfirmation />;

  const timeZone = settings.timezone;
  const dateLabel = formatInTimeZone(booking.startsAt, timeZone, {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  });
  const timeLabel = formatInTimeZone(booking.startsAt, timeZone, { hour: "numeric", minute: "2-digit" });
  const durationLabel = `${booking.durationMinutesSnapshot} minutes`;
  const total = money(booking.totalCad.toString());
  const isConfirmed = booking.status === "CONFIRMED";

  const calendarHref = googleCalendarUrl({
    title: `${booking.serviceNameSnapshot} at ${siteConfig.name}`,
    details: `Booking reference: ${booking.bookingNumber}\nPayment is collected at the clinic.`,
    location: siteConfig.address.full,
    start: booking.startsAt,
    end: booking.endsAt,
    timeZone,
  });

  return (
    <Container className="pt-28 pb-14 sm:pt-32">
      <div className="mx-auto max-w-2xl">
        <div className="rounded-3xl border border-line bg-white p-7 text-center shadow-sm sm:p-10">
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-sage text-green-700">
            <CheckCircle2 className="h-8 w-8" aria-hidden />
          </span>
          <h1 className="font-display mt-5 text-2xl font-semibold text-ink sm:text-3xl">
            {isConfirmed ? "Appointment Confirmed!" : "Appointment update"}
          </h1>
          <p className="mt-2 text-sm text-muted">
            {isConfirmed ? "Your appointment has been successfully booked." : "This appointment is not currently confirmed."}
          </p>
          <p className="mt-3 text-xs text-muted">
            Confirmation number <strong className="text-ink">{booking.bookingNumber}</strong>
          </p>
        </div>

        <div className="mt-5 rounded-3xl border border-line bg-white p-7 sm:p-10">
          <h2 className="font-display text-lg font-semibold text-ink">Your appointment</h2>
          <dl className="mt-3 divide-y divide-line text-sm">
            <ConfirmationRow label="Service" value={booking.serviceNameSnapshot} />
            <ConfirmationRow label="Practitioner" value={booking.staffNameSnapshot} />
            <ConfirmationRow label="Date" value={dateLabel} />
            <ConfirmationRow label="Time" value={timeLabel} />
            <ConfirmationRow label="Duration" value={durationLabel} />
            <ConfirmationRow label="Estimated total" value={total} strong />
          </dl>
          <p className="mt-3 text-sm text-muted">Payment is collected at the clinic after your appointment.</p>

          <div className="mt-7">
            <h2 className="font-display text-lg font-semibold text-ink">What&rsquo;s next?</h2>
            <ul className="mt-3 space-y-2 text-sm text-ink">
              <li className="flex gap-2"><span aria-hidden className="text-olive">•</span>A confirmation email will be sent to your email address.</li>
              <li className="flex gap-2"><span aria-hidden className="text-olive">•</span>Please arrive a few minutes before your appointment.</li>
              <li className="flex gap-2"><span aria-hidden className="text-olive">•</span>Payment will be collected at the clinic.</li>
              <li className="flex gap-2"><span aria-hidden className="text-olive">•</span>Complete any intake forms if applicable.</li>
            </ul>
            <p className="mt-3 text-xs text-muted">Didn&rsquo;t receive the email? Check your spam folder or call us.</p>
          </div>

          <div className="mt-6 space-y-1.5 text-sm">
            <p className="flex items-start gap-2 text-ink">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-olive" aria-hidden />
              {siteConfig.address.full}
            </p>
            <a href={siteConfig.contact.phoneHref} className="flex items-center gap-2 text-olive hover:underline">
              <Phone className="h-4 w-4 shrink-0" aria-hidden />
              {siteConfig.contact.phoneDisplay}
            </a>
          </div>

          <div className="mt-7 space-y-3">
            <a
              href={calendarHref}
              target="_blank"
              rel="noopener noreferrer"
              className="flex w-full items-center justify-center gap-2 rounded-full bg-olive px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-olive-dark"
            >
              <CalendarPlus className="h-4 w-4" aria-hidden />
              Add to Google Calendar
            </a>
            <Link
              href="/"
              className="flex w-full items-center justify-center gap-2 rounded-full border border-line px-6 py-3 text-sm font-semibold text-ink transition-colors hover:bg-cream"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden />
              Return to Website
            </Link>
          </div>
        </div>

        <p className="mt-4 text-center text-xs text-muted">
          To change or cancel this appointment, use the secure link in your confirmation email before the cancellation cutoff.
        </p>
      </div>
    </Container>
  );
}

function ConfirmationRow({ label, value, strong = false }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="flex justify-between gap-4 py-3">
      <dt className="text-muted">{label}</dt>
      <dd className={`text-right ${strong ? "text-base font-semibold text-olive" : "font-medium text-ink"}`}>{value}</dd>
    </div>
  );
}

function InvalidConfirmation() {
  return (
    <Container className="pt-28 pb-14 sm:pt-32">
      <div className="mx-auto max-w-2xl rounded-3xl border border-line bg-white p-7 text-center sm:p-10">
        <h1 className="font-display text-2xl font-semibold text-ink">Confirmation unavailable</h1>
        <p className="mt-2 text-sm text-muted">
          This confirmation link is invalid or has expired. A link cannot be used as proof of a booking on its own. If
          you just booked, check your confirmation email or contact the clinic.
        </p>
        <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-center">
          <Link
            href="/book"
            className="inline-flex items-center justify-center rounded-full bg-olive px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-olive-dark"
          >
            Book an appointment
          </Link>
          <Link
            href="/"
            className="inline-flex items-center justify-center rounded-full border border-line px-5 py-2.5 text-sm font-semibold text-ink transition-colors hover:bg-cream"
          >
            Return to website
          </Link>
        </div>
        <p className="mt-4 text-sm text-muted">
          Call us at{" "}
          <a href={siteConfig.contact.phoneHref} className="font-medium text-olive hover:underline">
            {siteConfig.contact.phoneDisplay}
          </a>
          .
        </p>
      </div>
    </Container>
  );
}
