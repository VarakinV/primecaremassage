import { BookingStatus } from "@/generated/prisma/client";
import { clinicLocalParts, localDateTimeToUtc } from "@/lib/modules/booking/clinic-time";

export type KpiBooking = {
  clientProfileId: string;
  startsAt: Date;
  status: BookingStatus;
  totalCad: { toString(): string } | number | string;
};

export type MonthMetrics = {
  total: number;
  completed: number;
  completedRate: number;
  revenue: number;
  averageRevenue: number;
  cancelled: number;
  cancellationRate: number;
  noShow: number;
  noShowRate: number;
  newClients: number;
  returningClients: number;
};

export type AdminKpiData = {
  current: MonthMetrics;
  previous: MonthMetrics;
  currentMonthLabel: string;
  previousMonthLabel: string;
};

function monthStart(date: string) {
  return `${date.slice(0, 7)}-01`;
}

function shiftMonth(date: string, delta: number) {
  const [year, month] = date.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1 + delta, 1)).toISOString().slice(0, 10);
}

function monthLabel(date: string) {
  return new Intl.DateTimeFormat("en-CA", { month: "long", year: "numeric", timeZone: "UTC" }).format(
    new Date(`${date}T12:00:00Z`),
  );
}

function measure(bookings: KpiBooking[], completedBefore: Set<string>): MonthMetrics {
  const total = bookings.length;
  const completedBookings = bookings.filter((booking) => booking.status === BookingStatus.COMPLETED);
  const completed = completedBookings.length;
  const revenue = completedBookings.reduce((sum, booking) => sum + Number(booking.totalCad), 0);
  const cancelled = bookings.filter((booking) => booking.status === BookingStatus.CANCELLED).length;
  const noShow = bookings.filter((booking) => booking.status === BookingStatus.NO_SHOW).length;

  const completedClients = new Set(completedBookings.map((booking) => booking.clientProfileId));
  let newClients = 0;
  let returningClients = 0;
  for (const clientId of completedClients) {
    if (completedBefore.has(clientId)) returningClients += 1;
    else newClients += 1;
  }

  return {
    total,
    completed,
    completedRate: total ? (completed / total) * 100 : 0,
    revenue,
    averageRevenue: completed ? revenue / completed : 0,
    cancelled,
    cancellationRate: total ? (cancelled / total) * 100 : 0,
    noShow,
    noShowRate: total ? (noShow / total) * 100 : 0,
    newClients,
    returningClients,
  };
}

/**
 * Monthly KPIs for the admin dashboard, scoped to the clinic timezone.
 * Current month is compared with the full previous calendar month.
 * Revenue, completed appointments, and new/returning clients are based on
 * COMPLETED appointments; total bookings and rates include all statuses.
 */
export function computeAdminKpis(
  bookings: KpiBooking[],
  timezone: string,
  now = new Date(),
): AdminKpiData | null {
  const today = clinicLocalParts(now, timezone).date;
  const currentStartDate = monthStart(today);
  const previousStartDate = shiftMonth(currentStartDate, -1);
  const nextStartDate = shiftMonth(currentStartDate, 1);

  const currentStart = localDateTimeToUtc(currentStartDate, 0, timezone);
  const currentEnd = localDateTimeToUtc(nextStartDate, 0, timezone);
  const previousStart = localDateTimeToUtc(previousStartDate, 0, timezone);
  if (!currentStart || !currentEnd || !previousStart) return null;

  const currentBookings = bookings.filter(
    (booking) => booking.startsAt >= currentStart && booking.startsAt < currentEnd,
  );
  const previousBookings = bookings.filter(
    (booking) => booking.startsAt >= previousStart && booking.startsAt < currentStart,
  );

  const completedBeforeCurrent = new Set(
    bookings
      .filter((booking) => booking.status === BookingStatus.COMPLETED && booking.startsAt < currentStart)
      .map((booking) => booking.clientProfileId),
  );
  const completedBeforePrevious = new Set(
    bookings
      .filter((booking) => booking.status === BookingStatus.COMPLETED && booking.startsAt < previousStart)
      .map((booking) => booking.clientProfileId),
  );

  return {
    current: measure(currentBookings, completedBeforeCurrent),
    previous: measure(previousBookings, completedBeforePrevious),
    currentMonthLabel: monthLabel(currentStartDate),
    previousMonthLabel: monthLabel(previousStartDate),
  };
}
