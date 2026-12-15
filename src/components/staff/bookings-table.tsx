"use client";

import Link from "next/link";
import { useDeferredValue, useMemo, useState } from "react";

import { inputClass } from "@/components/auth/field";
import { Pagination } from "@/components/ui/pagination";

export type StaffBookingRow = {
  id: string;
  bookingNumber: string;
  status: string;
  startsAtIso: string;
  startsAtLabel: string;
  durationMinutes: number;
  serviceName: string;
  clientName: string;
  clientEmail: string;
};

const PAGE_SIZE = 10;
type StatusFilter = "all" | "upcoming" | "past" | "cancelled";

function statusClass(status: string) {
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

export function StaffBookingsTable({
  bookings,
  nowMs,
}: {
  bookings: StaffBookingRow[];
  nowMs: number;
}) {
  const [filter, setFilter] = useState<StatusFilter>("all");
  const [query, setQuery] = useState("");
  const deferredQuery = useDeferredValue(query);
  const [page, setPage] = useState(1);

  const filtered = useMemo(() => {
    const needle = deferredQuery.trim().toLowerCase();
    return bookings.filter((booking) => {
      const startsAtMs = Date.parse(booking.startsAtIso);
      const matchesStatus =
        filter === "all"
          ? true
          : filter === "upcoming"
            ? booking.status === "CONFIRMED" && startsAtMs >= nowMs
            : filter === "past"
              ? (booking.status === "CONFIRMED" && startsAtMs < nowMs) ||
                booking.status === "COMPLETED" ||
                booking.status === "NO_SHOW"
              : booking.status === "CANCELLED";
      if (!matchesStatus) return false;
      if (!needle) return true;
      return (
        booking.clientName.toLowerCase().includes(needle) ||
        booking.clientEmail.toLowerCase().includes(needle)
      );
    });
  }, [bookings, deferredQuery, filter, nowMs]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount);
  const pageRows = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl font-semibold text-ink">My bookings</h1>
        <p className="mt-1 text-sm text-muted">Appointments assigned to you. View details, but you cannot edit them.</p>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="w-full sm:max-w-xs">
          <label htmlFor="staff-booking-search" className="sr-only">Search client name or email</label>
          <input
            id="staff-booking-search"
            type="search"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setPage(1);
            }}
            placeholder="Search client name or email"
            className={inputClass}
          />
        </div>
        <div className="w-full sm:w-44">
          <label htmlFor="staff-booking-status" className="sr-only">Filter by status</label>
          <select
            id="staff-booking-status"
            value={filter}
            onChange={(event) => {
              setFilter(event.target.value as StatusFilter);
              setPage(1);
            }}
            className={inputClass}
          >
            <option value="all">All statuses</option>
            <option value="upcoming">Upcoming</option>
            <option value="past">Past</option>
            <option value="cancelled">Cancelled</option>
          </select>
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-line bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-line bg-sage/60 text-xs uppercase tracking-wide text-muted">
              <tr>
                <th scope="col" className="px-4 py-3">Booking</th>
                <th scope="col" className="px-4 py-3">When</th>
                <th scope="col" className="px-4 py-3">Client</th>
                <th scope="col" className="px-4 py-3">Service</th>
                <th scope="col" className="px-4 py-3">Duration</th>
                <th scope="col" className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {pageRows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-muted">No bookings match your filters.</td>
                </tr>
              ) : null}
              {pageRows.map((booking) => (
                <tr key={booking.id}>
                  <td className="px-4 py-3">
                    <Link href={`/staff/bookings/${booking.id}`} className="font-semibold text-olive underline-offset-4 hover:underline">
                      {booking.bookingNumber}
                    </Link>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3">{booking.startsAtLabel}</td>
                  <td className="px-4 py-3">
                    <p className="font-medium text-ink">{booking.clientName}</p>
                    <p className="text-xs text-muted">{booking.clientEmail}</p>
                  </td>
                  <td className="px-4 py-3">{booking.serviceName}</td>
                  <td className="whitespace-nowrap px-4 py-3">{booking.durationMinutes} min</td>
                  <td className="px-4 py-3">
                    <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${statusClass(booking.status)}`}>
                      {booking.status.replaceAll("_", " ").toLowerCase()}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Pagination page={currentPage} pageSize={PAGE_SIZE} total={filtered.length} onPageChange={setPage} />
      </div>
    </div>
  );
}
