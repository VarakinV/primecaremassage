"use client";

import { useState, useTransition } from "react";
import Link from "next/link";

import { cancelGuestBookingAction } from "@/app/(website)/book/actions";
import { FormError, FormSuccess } from "@/components/auth/field";
import type { BookingStatus } from "@/generated/prisma/client";

export type GuestBookingDetails = {
  bookingNumber: string;
  status: BookingStatus;
  startsAt: string;
  startsAtLabel: string;
  endsAt: string;
  endsAtLabel: string;
  serviceName: string;
  staffName: string;
  durationMinutes: number;
  subtotalCad: string;
  taxTotalCad: string;
  totalCad: string;
  taxes: Array<{ name: string; ratePercent: string; amountCad: string }>;
  cancelCutoffHours: number;
};

function money(value: string) {
  return new Intl.NumberFormat("en-CA", { style: "currency", currency: "CAD" }).format(Number(value));
}

export function GuestBookingManager({ booking, token, canCancel }: { booking: GuestBookingDetails; token: string; canCancel: boolean }) {
  const [confirming, setConfirming] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [emailWarning, setEmailWarning] = useState(false);

  function cancel() {
    setError(null);
    const data = new FormData();
    data.set("token", token);
    startTransition(async () => {
      const result = await cancelGuestBookingAction(data);
      if (result.status === "success") {
        setSuccess(result.message ?? "Your booking was cancelled.");
        setEmailWarning(result.emailsDelivered === false);
        setConfirming(false);
      } else {
        setError(result.message ?? "We couldn't cancel this booking.");
      }
    });
  }

  const cancelled = success !== null || booking.status === "CANCELLED";

  return (
    <div className="rounded-3xl border border-line bg-white p-6 shadow-sm sm:p-8">
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-olive">Booking {booking.bookingNumber}</p>
      <h1 className="font-display mt-2 text-2xl font-semibold text-ink">
        {cancelled ? "Booking cancelled" : "Your appointment"}
      </h1>
      {success ? <div className="mt-4"><FormSuccess>{success}</FormSuccess></div> : null}
      <dl className="mt-6 space-y-3 text-sm">
        <div className="flex flex-wrap justify-between gap-2"><dt className="text-muted">Service</dt><dd className="font-medium text-ink">{booking.serviceName}</dd></div>
        <div className="flex flex-wrap justify-between gap-2"><dt className="text-muted">Therapist</dt><dd className="font-medium text-ink">{booking.staffName}</dd></div>
        <div className="flex flex-wrap justify-between gap-2"><dt className="text-muted">When</dt><dd className="font-medium text-ink">{booking.startsAtLabel}</dd></div>
        <div className="flex flex-wrap justify-between gap-2"><dt className="text-muted">Ends</dt><dd className="font-medium text-ink">{booking.endsAtLabel}</dd></div>
        <div className="flex flex-wrap justify-between gap-2"><dt className="text-muted">Duration</dt><dd className="font-medium text-ink">{booking.durationMinutes} minutes</dd></div>
      </dl>
      <div className="mt-5 border-t border-line pt-4">
        <dl className="space-y-2 text-sm">
          <div className="flex justify-between gap-3"><dt className="text-muted">Subtotal</dt><dd>{money(booking.subtotalCad)}</dd></div>
          {booking.taxes.map((tax, index) => (
            <div key={`${tax.name}-${index}`} className="flex justify-between gap-3"><dt className="text-muted">{tax.name} ({tax.ratePercent}%)</dt><dd>{money(tax.amountCad)}</dd></div>
          ))}
          <div className="flex justify-between gap-3"><dt className="text-muted">Total tax</dt><dd>{money(booking.taxTotalCad)}</dd></div>
          <div className="flex justify-between gap-3 border-t border-line pt-2 text-base font-semibold"><dt>Total</dt><dd>{money(booking.totalCad)}</dd></div>
        </dl>
      </div>
      {emailWarning ? <p role="alert" className="mt-4 text-sm text-red-700">Your booking was cancelled, but a notification email could not be delivered. Contact the clinic if needed.</p> : null}
      {error ? <div className="mt-4"><FormError message={error} /></div> : null}
      {!cancelled && canCancel ? (
        <div className="mt-6 border-t border-line pt-5">
          {confirming ? (
            <div className="rounded-xl border border-red-200 bg-red-50 p-4">
              <p className="text-sm font-semibold text-red-900">Cancel this appointment?</p>
              <p className="mt-1 text-sm text-red-800">To change your appointment time, cancel and make a new booking.</p>
              <div className="mt-3 flex flex-wrap justify-end gap-2">
                <button type="button" onClick={() => setConfirming(false)} disabled={isPending} className="rounded-full border border-line bg-white px-4 py-2 text-sm font-semibold text-ink">Keep appointment</button>
                <button type="button" onClick={cancel} disabled={isPending} className="rounded-full bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-60">{isPending ? "Cancelling…" : "Confirm cancellation"}</button>
              </div>
            </div>
          ) : (
            <button type="button" onClick={() => setConfirming(true)} className="rounded-full border border-red-300 px-5 py-2.5 text-sm font-semibold text-red-700 transition-colors hover:bg-red-50">Cancel booking</button>
          )}
        </div>
      ) : null}
      {!cancelled && !canCancel ? (
        <p className="mt-6 rounded-xl bg-cream px-4 py-3 text-sm text-muted">
          The online cancellation window has closed. Please call the clinic for help.
        </p>
      ) : null}
      <Link href="/book" className="mt-6 inline-flex text-sm font-semibold text-olive underline-offset-4 hover:underline">
        Book another appointment
      </Link>
    </div>
  );
}
