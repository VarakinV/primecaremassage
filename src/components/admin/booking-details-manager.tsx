"use client";

import { useState, useTransition, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { cancelAdminBookingAction, reassignBookingStaffAction, updateBookingStatusAction } from "@/app/(admin)/admin/booking-actions";
import { ActionForm } from "@/components/admin/admin-forms";
import { useToast } from "@/components/ui/toaster";
import { inputClass, labelClass } from "@/components/auth/field";
import type { BookingStatus } from "@/generated/prisma/client";

export type BookingDetails = {
  id: string;
  bookingNumber: string;
  status: BookingStatus;
  startsAt: string;
  startsAtLabel: string;
  endsAt: string;
  endsAtLabel: string;
  clientNameSnapshot: string;
  clientEmailSnapshot: string;
  clientPhoneSnapshot: string | null;
  serviceNameSnapshot: string;
  staffNameSnapshot: string;
  clientFirstName: string;
  clientLastName: string;
  clientEmail: string;
  clientPhone: string | null;
  serviceId: string;
  staffId: string;
  subtotalCad: string;
  taxTotalCad: string;
  totalCad: string;
  cancellationReason: string | null;
  cancelledAt: string | null;
  cancelledAtLabel: string | null;
  taxes: Array<{ name: string; ratePercent: string; amountCad: string }>;
  history: Array<{
    previousStatus: BookingStatus | null;
    newStatus: BookingStatus;
    reason: string | null;
    createdAt: string;
    createdAtLabel: string;
    changedByName: string | null;
  }>;
  notifications: Array<{
    type: string;
    status: string;
    recipientEmail: string;
    sentAt: string | null;
    lastErrorCode: string | null;
  }>;
};

export type BookingStaffOption = { id: string; displayName: string };

function formatMoney(value: string) {
  return new Intl.NumberFormat("en-CA", { style: "currency", currency: "CAD" }).format(Number(value));
}

function statusBadgeClass(status: BookingStatus) {
  switch (status) {
    case "CONFIRMED":
      return "bg-blue-100 text-blue-800";
    case "COMPLETED":
      return "bg-green-100 text-green-800";
    case "CANCELLED":
      return "bg-orange-100 text-orange-800";
    case "NO_SHOW":
      return "bg-red-100 text-red-800";
    default:
      return "bg-stone-100 text-muted";
  }
}

export function BookingDetailsManager({ booking, staff }: { booking: BookingDetails; staff: BookingStaffOption[] }) {
  const isConfirmed = booking.status === "CONFIRMED";

  return (
    <div>
      <nav className="mb-5 text-sm text-muted">
        <Link href="/admin/bookings" className="text-olive underline-offset-4 hover:underline">Bookings</Link>
        <span className="px-2">/</span>
        <span>{booking.bookingNumber}</span>
      </nav>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold text-ink">{booking.bookingNumber}</h1>
          <p className="mt-1 text-sm text-muted">{booking.startsAtLabel}</p>
        </div>
        <span className={`rounded-full px-3 py-1.5 text-xs font-semibold ${statusBadgeClass(booking.status)}`}>
          {booking.status.toLowerCase().replaceAll("_", " ")}
        </span>
      </div>

      <div className="mt-6 grid gap-5 lg:grid-cols-2">
        <section className="rounded-2xl border border-line bg-white p-5 sm:p-6">
          <h2 className="font-display text-lg font-semibold text-ink">Client</h2>
          <p className="mt-3 font-semibold text-ink">{booking.clientNameSnapshot}</p>
          <p className="mt-1 text-sm text-muted">{booking.clientEmailSnapshot}</p>
          <p className="mt-1 text-sm text-muted">{booking.clientPhoneSnapshot || "Phone not provided"}</p>
        </section>
        <section className="rounded-2xl border border-line bg-white p-5 sm:p-6">
          <h2 className="font-display text-lg font-semibold text-ink">Appointment</h2>
          <p className="mt-3 font-semibold text-ink">{booking.serviceNameSnapshot}</p>
          <p className="mt-1 text-sm text-muted">Therapist: {booking.staffNameSnapshot}</p>
          <p className="mt-1 text-sm text-muted">Until {booking.endsAtLabel}</p>
        </section>
      </div>

      <section className="mt-5 rounded-2xl border border-line bg-white p-5 sm:p-6">
        <h2 className="font-display text-lg font-semibold text-ink">Price</h2>
        <dl className="mt-4 max-w-md space-y-2 text-sm">
          <div className="flex justify-between gap-4"><dt className="text-muted">Subtotal</dt><dd className="font-medium text-ink">{formatMoney(booking.subtotalCad)}</dd></div>
          {booking.taxes.map((tax, index) => (
            <div key={`${tax.name}-${index}`} className="flex justify-between gap-4">
              <dt className="text-muted">{tax.name} ({tax.ratePercent}%)</dt>
              <dd className="font-medium text-ink">{formatMoney(tax.amountCad)}</dd>
            </div>
          ))}
          <div className="flex justify-between gap-4"><dt className="text-muted">Total tax</dt><dd className="font-medium text-ink">{formatMoney(booking.taxTotalCad)}</dd></div>
          <div className="flex justify-between gap-4 border-t border-line pt-2 text-base"><dt className="font-semibold text-ink">Total</dt><dd className="font-semibold text-ink">{formatMoney(booking.totalCad)}</dd></div>
        </dl>
      </section>

      {booking.status !== "CANCELLED" ? (
        <BookingStatusControl bookingId={booking.id} status={booking.status} />
      ) : null}

      {isConfirmed ? (
        <section className="mt-5 grid gap-5 lg:grid-cols-2">
          <div className="rounded-2xl border border-line bg-white p-5 sm:p-6">
            <h2 className="font-display text-lg font-semibold text-ink">Therapist assignment</h2>
            <p className="mt-1 text-sm text-muted">Reassigning checks service qualifications and overlapping appointments.</p>
            <ActionForm action={reassignBookingStaffAction} submitLabel="Save therapist">
              {(fieldErrors) => (
                <>
                  <input type="hidden" name="bookingId" value={booking.id} />
                  <div>
                    <label htmlFor="staffId" className={labelClass}>Therapist</label>
                    <select id="staffId" name="staffId" defaultValue={booking.staffId} className={inputClass}>
                      {staff.map((member) => <option key={member.id} value={member.id}>{member.displayName}</option>)}
                    </select>
                    {fieldErrors.staffId ? <p role="alert" className="mt-1 text-sm text-red-700">{fieldErrors.staffId}</p> : null}
                  </div>
                </>
              )}
            </ActionForm>
          </div>
          <CancelBookingAction bookingId={booking.id} bookingNumber={booking.bookingNumber} />
        </section>
      ) : null}

      {booking.status === "CANCELLED" ? (
        <section className="mt-5 rounded-2xl border border-red-200 bg-red-50 p-5 sm:p-6">
          <h2 className="font-semibold text-red-900">Cancellation</h2>
          <p className="mt-2 text-sm text-red-800">Cancelled {booking.cancelledAtLabel ?? ""}</p>
          {booking.cancellationReason ? <p className="mt-1 text-sm text-red-800">Reason: {booking.cancellationReason}</p> : null}
        </section>
      ) : null}

      <section className="mt-5 rounded-2xl border border-line bg-white p-5 sm:p-6">
        <h2 className="font-display text-lg font-semibold text-ink">Status history</h2>
        {booking.history.length === 0 ? <p className="mt-2 text-sm text-muted">No status changes recorded.</p> : null}
        <ol className="mt-3 space-y-3">
          {booking.history.map((event, index) => (
            <li key={`${event.createdAt}-${index}`} className="border-l-2 border-sage pl-3">
              <p className="text-sm font-medium text-ink">
                {event.previousStatus ? `${event.previousStatus.toLowerCase()} → ` : ""}{event.newStatus.toLowerCase()}
              </p>
              <p className="text-xs text-muted">{event.createdAtLabel} · {event.changedByName ?? "Client"}</p>
              {event.reason ? <p className="mt-1 text-xs text-muted">{event.reason}</p> : null}
            </li>
          ))}
        </ol>
      </section>

      <section className="mt-5 rounded-2xl border border-line bg-white p-5 sm:p-6">
        <h2 className="font-display text-lg font-semibold text-ink">Email notifications</h2>
        <ul className="mt-3 space-y-2 text-sm">
          {booking.notifications.map((notice, index) => (
            <li key={`${notice.type}-${index}`} className="flex flex-wrap justify-between gap-2 border-b border-line pb-2 last:border-0">
              <span className="text-ink">{notice.type.toLowerCase().replaceAll("_", " ")} · {notice.recipientEmail}</span>
              <span className={notice.status === "SENT" ? "text-green-700" : "text-red-700"}>
                {notice.status.toLowerCase()}{notice.lastErrorCode ? ` (${notice.lastErrorCode})` : ""}
              </span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

function CancelBookingAction({ bookingId, bookingNumber }: { bookingId: string; bookingNumber: string }) {
  const [confirming, setConfirming] = useState(false);
  const [isPending, startTransition] = useTransition();
  const toast = useToast();
  const router = useRouter();

  if (!confirming) {
    return (
      <section className="rounded-2xl border border-red-200 bg-white p-5 sm:p-6">
        <h2 className="font-display text-lg font-semibold text-ink">Cancel booking</h2>
        <p className="mt-1 text-sm text-muted">This sends cancellation emails to the client and clinic inbox.</p>
        <button type="button" onClick={() => setConfirming(true)} className="mt-4 rounded-full border border-red-300 px-5 py-2.5 text-sm font-semibold text-red-700 transition-colors hover:bg-red-50">
          Cancel booking
        </button>
      </section>
    );
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    startTransition(async () => {
      const result = await cancelAdminBookingAction(formData);
      toast(result.status === "success" ? "success" : "error", result.message ?? "Something went wrong.");
      if (result.status === "success") {
        setConfirming(false);
        router.refresh();
      }
    });
  }

  return (
    <section className="rounded-2xl border border-red-200 bg-white p-5 sm:p-6">
      <h2 className="font-display text-lg font-semibold text-ink">Confirm cancellation</h2>
      <p className="mt-1 text-sm text-muted">Cancel {bookingNumber} and notify the client?</p>
      <form onSubmit={handleSubmit} className="mt-3 space-y-3">
        <input type="hidden" name="id" value={bookingId} />
        <div>
          <label htmlFor="cancellation-reason" className={labelClass}>Reason (optional)</label>
          <textarea id="cancellation-reason" name="reason" maxLength={500} rows={2} className={inputClass} />
        </div>
        <div className="flex justify-end gap-2">
          <button type="button" onClick={() => setConfirming(false)} disabled={isPending} className="rounded-full border border-line px-4 py-2 text-sm font-semibold text-ink hover:bg-cream disabled:opacity-60">
            Keep booking
          </button>
          <button type="submit" disabled={isPending} className="rounded-full bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-60">
            {isPending ? "Cancelling…" : "Confirm cancellation"}
          </button>
        </div>
      </form>
    </section>
  );
}


function BookingStatusControl({ bookingId, status }: { bookingId: string; status: BookingStatus }) {
  const router = useRouter();
  return (
    <section className="mt-5 rounded-2xl border border-line bg-white p-5 sm:p-6">
      <h2 className="font-display text-lg font-semibold text-ink">Appointment status</h2>
      <p className="mt-1 text-sm text-muted">
        Mark this appointment as confirmed, completed, or a no-show. Cancellation is handled by the cancel action.
      </p>
      <div className="mt-4 max-w-xs">
        <ActionForm action={updateBookingStatusAction} submitLabel="Update status" onSuccess={() => router.refresh()}>
          {(fieldErrors) => (
            <>
              <input type="hidden" name="id" value={bookingId} />
              <label htmlFor="booking-status" className={labelClass}>Status</label>
              <select key={status} id="booking-status" name="status" defaultValue={status} className={inputClass}>
                <option value="CONFIRMED">Confirmed</option>
                <option value="COMPLETED">Completed</option>
                <option value="NO_SHOW">No-show</option>
              </select>
              {fieldErrors.status ? <p role="alert" className="mt-1 text-sm text-red-700">{fieldErrors.status}</p> : null}
            </>
          )}
        </ActionForm>
      </div>
    </section>
  );
}
