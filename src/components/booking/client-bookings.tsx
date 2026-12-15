"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { XCircle } from "lucide-react";

import { cancelOwnBookingAction } from "@/app/(account)/account/actions";
import { Modal } from "@/components/ui/modal";
import { Pagination } from "@/components/ui/pagination";
import { useToast } from "@/components/ui/toaster";
import type { BookingStatus } from "@/generated/prisma/client";

const PAGE_SIZE = 10;

export type ClientBooking = {
  id: string;
  bookingNumber: string;
  status: BookingStatus;
  startsAtLabel: string;
  serviceName: string;
  staffName: string;
  totalCad: string;
  canCancel: boolean;
};

function money(value: string) {
  return new Intl.NumberFormat("en-CA", { style: "currency", currency: "CAD" }).format(Number(value));
}

function statusClass(status: BookingStatus) {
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

export function ClientBookings({ bookings }: { bookings: ClientBooking[] }) {
  const router = useRouter();
  const toast = useToast();
  const [confirming, setConfirming] = useState<ClientBooking | null>(null);
  const [isPending, startTransition] = useTransition();
  const [page, setPage] = useState(1);

  const pageCount = Math.max(1, Math.ceil(bookings.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount);
  const pageRows = bookings.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  function cancelBooking() {
    if (!confirming) return;
    const formData = new FormData();
    formData.set("bookingId", confirming.id);
    startTransition(async () => {
      const result = await cancelOwnBookingAction(formData);
      toast(result.status === "success" ? "success" : "error", result.message ?? "Something went wrong.");
      if (result.status === "success") {
        setConfirming(null);
        router.refresh();
      }
    });
  }

  return (
    <section aria-labelledby="my-bookings-heading">
      <h2 id="my-bookings-heading" className="font-display text-xl font-semibold text-ink">My bookings</h2>
      <p className="mt-1 text-sm text-muted">Your appointments with PrimeCare Massage Therapy.</p>

      <div className="mt-4 overflow-hidden rounded-2xl border border-line bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-line bg-sage/60 text-xs uppercase tracking-wide text-muted">
              <tr>
                <th scope="col" className="px-4 py-3">Date</th>
                <th scope="col" className="px-4 py-3">Booking ID</th>
                <th scope="col" className="px-4 py-3">Service</th>
                <th scope="col" className="px-4 py-3">Therapist</th>
                <th scope="col" className="px-4 py-3">Total</th>
                <th scope="col" className="px-4 py-3">Status</th>
                <th scope="col" className="px-4 py-3 text-right">
                  <span className="sr-only">Cancel</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {bookings.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-muted">You do not have any bookings yet.</td>
                </tr>
              ) : null}
              {pageRows.map((booking) => (
                <tr key={booking.id}>
                  <td className="whitespace-nowrap px-4 py-3">{booking.startsAtLabel}</td>
                  <td className="px-4 py-3 font-medium text-ink">{booking.bookingNumber}</td>
                  <td className="px-4 py-3">{booking.serviceName}</td>
                  <td className="px-4 py-3">{booking.staffName}</td>
                  <td className="whitespace-nowrap px-4 py-3">{money(booking.totalCad)}</td>
                  <td className="px-4 py-3">
                    <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${statusClass(booking.status)}`}>
                      {booking.status.replaceAll("_", " ").toLowerCase()}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    {booking.status === "CONFIRMED" ? (
                      <button
                        type="button"
                        onClick={() => setConfirming(booking)}
                        disabled={!booking.canCancel}
                        aria-label={`Cancel booking ${booking.bookingNumber}`}
                        title={booking.canCancel ? "Cancel booking" : "The online cancellation window has closed. Please call the clinic."}
                        className="rounded-lg p-2 text-red-600 transition-colors hover:bg-red-50 disabled:cursor-not-allowed disabled:text-stone-300"
                      >
                        <XCircle className="h-5 w-5" aria-hidden />
                      </button>
                    ) : (
                      <span className="text-muted">—</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Pagination page={currentPage} pageSize={PAGE_SIZE} total={bookings.length} onPageChange={setPage} />
      </div>

      <Modal
        open={confirming !== null}
        onClose={() => (isPending ? undefined : setConfirming(null))}
        title="Cancel appointment"
      >
        <p className="text-sm text-ink">
          Cancel <strong>{confirming?.serviceName}</strong> on <strong>{confirming?.startsAtLabel}</strong>?
        </p>
        <p className="mt-2 text-sm text-muted">
          Booking {confirming?.bookingNumber}. To change the time instead, cancel this appointment and book a new one.
        </p>
        <div className="mt-5 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={() => setConfirming(null)}
            disabled={isPending}
            className="rounded-full border border-line px-4 py-2 text-sm font-semibold text-ink transition-colors hover:bg-cream disabled:opacity-60"
          >
            Keep booking
          </button>
          <button
            type="button"
            onClick={cancelBooking}
            disabled={isPending}
            className="rounded-full bg-red-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-red-700 disabled:opacity-60"
          >
            {isPending ? "Cancelling…" : "Confirm cancellation"}
          </button>
        </div>
      </Modal>
    </section>
  );
}
