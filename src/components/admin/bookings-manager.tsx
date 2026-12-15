"use client";

import { useDeferredValue, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CalendarDays, Plus } from "lucide-react";

import { createAdminBookingAction } from "@/app/(admin)/admin/booking-actions";
import { getAvailableSlotsAction } from "@/app/(website)/book/actions";
import { ActionForm } from "@/components/admin/admin-forms";
import { inputClass, labelClass } from "@/components/auth/field";
import { Pagination } from "@/components/ui/pagination";
import { Modal } from "@/components/ui/modal";
import type { AvailableSlot } from "@/lib/modules/booking/availability";

const PAGE_SIZE = 10;

export type AdminBookingRow = {
  id: string;
  bookingNumber: string;
  startsAt: string;
  startsAtLabel: string;
  serviceName: string;
  clientName: string;
  clientEmail: string;
  clientPhone: string | null;
  staffName: string;
  status: string;
  totalCad: string;
};

export type ClientOption = { id: string; name: string; email: string };
export type BookingServiceOption = {
  id: string;
  name: string;
  durationMinutes: number;
  priceCad: string;
  durations: Array<{ id: string; durationMinutes: number; priceCad: string }>;
  therapists: Array<{ id: string; displayName: string; gender: "MALE" | "FEMALE" | null }>;
};

export function BookingsManager({
  bookings,
  clients,
  services,
  timezone,
  minDate,
  maxDate,
  bookingConfigured,
  initialCreate = false,
}: {
  bookings: AdminBookingRow[];
  clients: ClientOption[];
  services: BookingServiceOption[];
  timezone: string;
  minDate: string;
  maxDate: string;
  bookingConfigured: boolean;
  initialCreate?: boolean;
}) {
  const router = useRouter();
  const [creating, setCreating] = useState(initialCreate);
  const [statusFilter, setStatusFilter] = useState("all");
  const [clientQuery, setClientQuery] = useState("");
  const [serviceQuery, setServiceQuery] = useState("");
  const deferredClient = useDeferredValue(clientQuery);
  const deferredService = useDeferredValue(serviceQuery);
  const [page, setPage] = useState(1);

  const filtered = useMemo(() => {
    const clientNeedle = deferredClient.trim().toLowerCase();
    const serviceNeedle = deferredService.trim().toLowerCase();
    return bookings.filter((booking) => {
      if (statusFilter !== "all" && booking.status !== statusFilter) return false;
      if (clientNeedle) {
        const haystack = [booking.clientName, booking.clientEmail, booking.clientPhone ?? ""].join(" ").toLowerCase();
        if (!haystack.includes(clientNeedle)) return false;
      }
      if (serviceNeedle && !booking.serviceName.toLowerCase().includes(serviceNeedle)) return false;
      return true;
    });
  }, [bookings, statusFilter, deferredClient, deferredService]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount);
  const pageRows = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  function closeCreate() {
    setCreating(false);
    if (initialCreate) router.replace("/admin/bookings");
  }

  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold text-ink">Bookings</h1>
          <p className="mt-1 text-sm text-muted">View appointments, create bookings for clients, and manage therapist assignments.</p>
        </div>
        <button
          type="button"
          onClick={() => setCreating(true)}
          disabled={!bookingConfigured}
          className="inline-flex items-center gap-2 rounded-full bg-olive px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-olive-dark disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Plus className="h-4 w-4" aria-hidden />
          New booking
        </button>
      </div>

      {!bookingConfigured ? (
        <p className="mt-5 rounded-xl border border-gold/40 bg-white px-4 py-3 text-sm text-ink">
          Configure clinic hours, lead time, and advance window in Availability before creating bookings.
        </p>
      ) : null}
      {clients.length === 0 ? (
        <p className="mt-3 rounded-xl border border-line bg-white px-4 py-3 text-sm text-muted">
          Add a client profile before creating a booking.
        </p>
      ) : null}

      <div className="mt-5 grid gap-3 sm:grid-cols-3">
        <div>
          <label htmlFor="booking-status-filter" className="sr-only">Filter by status</label>
          <select
            id="booking-status-filter"
            value={statusFilter}
            onChange={(event) => {
              setStatusFilter(event.target.value);
              setPage(1);
            }}
            className={inputClass}
          >
            <option value="all">All statuses</option>
            <option value="CONFIRMED">Confirmed</option>
            <option value="CANCELLED">Cancelled</option>
            <option value="COMPLETED">Completed</option>
            <option value="NO_SHOW">No-show</option>
          </select>
        </div>
        <div>
          <label htmlFor="booking-client-search" className="sr-only">Search client</label>
          <input
            id="booking-client-search"
            type="search"
            value={clientQuery}
            onChange={(event) => {
              setClientQuery(event.target.value);
              setPage(1);
            }}
            placeholder="Client name, email, or phone"
            className={inputClass}
          />
        </div>
        <div>
          <label htmlFor="booking-service-search" className="sr-only">Search service</label>
          <input
            id="booking-service-search"
            type="search"
            value={serviceQuery}
            onChange={(event) => {
              setServiceQuery(event.target.value);
              setPage(1);
            }}
            placeholder="Service name"
            className={inputClass}
          />
        </div>
      </div>

      <div className="mt-4 overflow-hidden rounded-2xl border border-line bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
          <thead className="border-b border-line bg-sage/60 text-xs uppercase tracking-wide text-muted">
            <tr>
              <th scope="col" className="px-4 py-3">Booking</th>
              <th scope="col" className="px-4 py-3">Date and time</th>
              <th scope="col" className="px-4 py-3">Client</th>
              <th scope="col" className="px-4 py-3">Service</th>
              <th scope="col" className="px-4 py-3">Therapist</th>
              <th scope="col" className="px-4 py-3">Total</th>
              <th scope="col" className="px-4 py-3">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {pageRows.length === 0 ? (
              <tr><td colSpan={7} className="px-4 py-8 text-muted">{bookings.length === 0 ? "No bookings yet." : "No bookings match your filters."}</td></tr>
            ) : null}
            {pageRows.map((booking) => (
              <tr key={booking.id}>
                <td className="px-4 py-3">
                  <Link href={`/admin/bookings/${booking.id}`} className="font-semibold text-olive underline-offset-4 hover:underline">
                    {booking.bookingNumber}
                  </Link>
                </td>
                <td className="whitespace-nowrap px-4 py-3">{booking.startsAtLabel}</td>
                <td className="px-4 py-3">
                  <p className="font-medium text-ink">{booking.clientName}</p>
                  <p className="text-xs text-muted">{booking.clientEmail}</p>
                </td>
                <td className="px-4 py-3">{booking.serviceName}</td>
                <td className="px-4 py-3">{booking.staffName}</td>
                <td className="whitespace-nowrap px-4 py-3">{formatMoney(booking.totalCad)}</td>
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

      <Modal open={creating} onClose={closeCreate} title="New booking">
        <AdminBookingForm
          clients={clients}
          services={services}
          timezone={timezone}
          minDate={minDate}
          maxDate={maxDate}
          onSuccess={closeCreate}
          onCancel={closeCreate}
        />
      </Modal>
    </div>
  );
}

function AdminBookingForm({
  clients,
  services,
  timezone,
  minDate,
  maxDate,
  onSuccess,
  onCancel,
}: {
  clients: ClientOption[];
  services: BookingServiceOption[];
  timezone: string;
  minDate: string;
  maxDate: string;
  onSuccess: () => void;
  onCancel: () => void;
}) {
  const router = useRouter();
  const [isFinding, startFinding] = useTransition();
  const [slots, setSlots] = useState<AvailableSlot[]>([]);
  const [selectedStart, setSelectedStart] = useState("");
  const [availabilityError, setAvailabilityError] = useState<string | null>(null);
  const [serviceId, setServiceId] = useState(services[0]?.id ?? "");
  const [durationId, setDurationId] = useState(services[0]?.durations[0]?.id ?? "");
  const [date, setDate] = useState(minDate);
  const [gender, setGender] = useState<"ANY" | "FEMALE" | "MALE">("ANY");
  const [staffId, setStaffId] = useState("");
  const selectedService = services.find((service) => service.id === serviceId) ?? null;
  const eligibleStaff = useMemo(
    () => (selectedService?.therapists ?? []).filter((therapist) => gender === "ANY" || therapist.gender === gender),
    [gender, selectedService],
  );

  function findSlots() {
    setAvailabilityError(null);
    setSlots([]);
    setSelectedStart("");
    if (!serviceId || !staffId) {
      setAvailabilityError("Choose a service, duration, and therapist first.");
      return;
    }
    startFinding(async () => {
      const result = await getAvailableSlotsAction({ serviceId, durationId, date, genderPreference: gender, staffId });
      if (result.status !== "success") {
        setAvailabilityError(result.message ?? "Availability is unavailable.");
        return;
      }
      setSlots(result.slots ?? []);
      if (!result.slots?.length) setAvailabilityError("No available times for that service, therapist, and date.");
    });
  }

  return (
    <ActionForm
      action={createAdminBookingAction}
      submitLabel="Create booking"
      submitDisabled={!selectedStart || !durationId || clients.length === 0 || !services.length}
      onCancel={onCancel}
      onSuccess={() => {
        router.refresh();
        onSuccess();
      }}
    >
      {(fieldErrors) => (
        <>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="clientProfileId" className={labelClass}>Client</label>
              <select id="clientProfileId" name="clientProfileId" required defaultValue="" className={inputClass}>
                <option value="" disabled>Choose a client</option>
                {clients.map((client) => <option key={client.id} value={client.id}>{client.name} — {client.email}</option>)}
              </select>
              {fieldErrors.clientProfileId ? <p role="alert" className="mt-1 text-sm text-red-700">{fieldErrors.clientProfileId}</p> : null}
            </div>
            <div>
              <label htmlFor="serviceId" className={labelClass}>Service</label>
              <select
                id="serviceId"
                name="serviceId"
                required
                value={serviceId}
                onChange={(event) => {
                  const nextService = services.find((service) => service.id === event.target.value);
                  setServiceId(event.target.value);
                  setDurationId(nextService?.durations[0]?.id ?? "");
                  setStaffId("");
                  setSlots([]);
                  setSelectedStart("");
                }}
                className={inputClass}
              >
                <option value="" disabled>Choose a service</option>
                {services.map((service) => <option key={service.id} value={service.id}>{service.name}</option>)}
              </select>
              {fieldErrors.serviceId ? <p role="alert" className="mt-1 text-sm text-red-700">{fieldErrors.serviceId}</p> : null}
            </div>
            <div>
              <label htmlFor="durationId" className={labelClass}>Duration</label>
              <select
                id="durationId"
                name="durationId"
                required
                value={durationId}
                onChange={(event) => { setDurationId(event.target.value); setSlots([]); setSelectedStart(""); }}
                className={inputClass}
              >
                <option value="" disabled>Choose a duration</option>
                {(selectedService?.durations ?? []).map((duration) => (
                  <option key={duration.id} value={duration.id}>{duration.durationMinutes} min · ${duration.priceCad}</option>
                ))}
              </select>
              {fieldErrors.durationId ? <p role="alert" className="mt-1 text-sm text-red-700">{fieldErrors.durationId}</p> : null}
            </div>
            <div>
              <label htmlFor="date" className={labelClass}>Date</label>
              <input
                id="date"
                type="date"
                min={minDate}
                max={maxDate}
                value={date}
                onChange={(event) => { setDate(event.target.value); setSlots([]); setSelectedStart(""); }}
                className={inputClass}
              />
            </div>
            <div>
              <label htmlFor="genderPreference" className={labelClass}>Gender preference</label>
              <select
                id="genderPreference"
                name="genderPreference"
                value={gender}
                onChange={(event) => { setGender(event.target.value as typeof gender); setStaffId(""); setSlots([]); setSelectedStart(""); }}
                className={inputClass}
              >
                <option value="ANY">Any</option>
                <option value="FEMALE">Female</option>
                <option value="MALE">Male</option>
              </select>
            </div>
            <div>
              <label htmlFor="staffId" className={labelClass}>Therapist</label>
              <select
                id="staffId"
                name="staffId"
                required
                value={staffId}
                onChange={(event) => { setStaffId(event.target.value); setSlots([]); setSelectedStart(""); }}
                className={inputClass}
              >
                <option value="" disabled>Choose a therapist</option>
                {eligibleStaff.map((staff) => <option key={staff.id} value={staff.id}>{staff.displayName}</option>)}
              </select>
              {fieldErrors.staffId ? <p role="alert" className="mt-1 text-sm text-red-700">{fieldErrors.staffId}</p> : null}
            </div>
          </div>
          <button
            type="button"
            onClick={findSlots}
            disabled={isFinding || !staffId || !serviceId || !durationId}
            className="inline-flex items-center gap-2 rounded-full border border-olive px-4 py-2 text-sm font-semibold text-olive transition-colors hover:bg-sage disabled:cursor-not-allowed disabled:opacity-50"
          >
            <CalendarDays className="h-4 w-4" aria-hidden />
            {isFinding ? "Finding times…" : "Find available times"}
          </button>
          {availabilityError ? <p role="status" className="text-sm text-muted">{availabilityError}</p> : null}
          {slots.length > 0 ? (
            <fieldset>
              <legend className="mb-2 text-sm font-semibold text-ink">Available times ({timezone})</legend>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {slots.map((slot) => (
                  <label key={slot.startsAt} className={`cursor-pointer rounded-xl border px-3 py-2 text-center text-sm font-semibold ${selectedStart === slot.startsAt ? "border-olive bg-olive text-white" : "border-line hover:border-olive"}`}>
                    <input type="radio" name="slotChoice" value={slot.startsAt} checked={selectedStart === slot.startsAt} onChange={() => setSelectedStart(slot.startsAt)} className="sr-only" />
                    {slot.timeLabel}
                  </label>
                ))}
              </div>
              <input type="hidden" name="startsAt" value={selectedStart} />
            </fieldset>
          ) : null}
          {fieldErrors.startsAt ? <p role="alert" className="text-sm text-red-700">{fieldErrors.startsAt}</p> : null}
        </>
      )}
    </ActionForm>
  );
}

function formatMoney(value: string) {
  return new Intl.NumberFormat("en-CA", { style: "currency", currency: "CAD" }).format(Number(value));
}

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
