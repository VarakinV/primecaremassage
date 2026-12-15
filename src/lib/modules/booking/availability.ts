import { BookingGenderPreference } from "@/generated/prisma/client";
import { prisma } from "@/lib/db/prisma";
import { dateOnlyAfterDay, dateOnlyFromDatabase, localDateTimeToUtc, clinicWeekday, formatTimeInTimeZone } from "@/lib/modules/booking/clinic-time";
import { getStaffCalendarBusy } from "@/lib/modules/integrations/google/google-calendar";

export const BOOKING_SLOT_INTERVAL_MINUTES = 15;

export class BookingInputError extends Error {}

export type AvailableSlot = {
  startsAt: string;
  endsAt: string;
  timeLabel: string;
  availableStaff: Array<{ id: string; displayName: string }>;
};

type MinuteWindow = { startMinute: number; endMinute: number };
type Interval = { start: Date; end: Date };

export async function listBookableServices() {
  return prisma.service.findMany({
    where: {
      isActive: true,
      OR: [{ categoryId: null }, { category: { is: { isActive: true } } }],
    },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    include: {
      category: { select: { id: true, name: true } },
      durations: {
        where: { isActive: true },
        orderBy: [{ sortOrder: "asc" }, { durationMinutes: "asc" }],
        select: { id: true, durationMinutes: true, priceCad: true },
      },
      staff: {
        where: { staff: { isActive: true } },
        include: {
          staff: {
            select: {
              id: true,
              displayName: true,
              gender: true,
              userId: true,
              user: { select: { avatarUpdatedAt: true } },
            },
          },
        },
      },
    },
  });
}

export async function getAvailableSlots(input: {
  serviceId: string;
  durationId?: string | null;
  date: string;
  genderPreference: BookingGenderPreference;
  staffId?: string | null;
}): Promise<AvailableSlot[]> {
  const settings = await prisma.clinicSettings.findUnique({ where: { id: 1 } });
  if (!settings || settings.leadTimeHours === null || settings.advanceWindowDays === null) return [];

  const service = await prisma.service.findUnique({
    where: { id: input.serviceId },
    include: {
      category: { select: { isActive: true } },
      durations: {
        where: { isActive: true },
        orderBy: [{ sortOrder: "asc" }, { durationMinutes: "asc" }],
        select: { id: true, durationMinutes: true },
      },
      staff: {
        where: { staff: { isActive: true } },
        include: { staff: { select: { id: true, displayName: true, gender: true, isActive: true } } },
      },
    },
  });
  if (!service || !service.isActive || service.category?.isActive === false) return [];

  const duration = input.durationId
    ? service.durations.find((candidate) => candidate.id === input.durationId)
    : service.durations[0];
  if (input.durationId && !duration) return [];
  const durationMinutes = duration?.durationMinutes ?? service.durationMinutes;

  const staff = service.staff
    .map((row) => row.staff)
    .filter((member) => {
      if (!member.isActive) return false;
      if (input.staffId && member.id !== input.staffId) return false;
      if (input.genderPreference === BookingGenderPreference.ANY) return true;
      return member.gender === input.genderPreference;
    })
    .sort((left, right) => left.displayName.localeCompare(right.displayName));
  if (staff.length === 0) return [];

  const weekday = clinicWeekday(input.date);
  const clinicWindows = await prisma.clinicOperatingHours.findMany({
    where: { dayOfWeek: weekday },
    orderBy: { startMinute: "asc" },
  });
  if (clinicWindows.length === 0) return [];

  const nextDate = dateOnlyAfterDay(input.date, 1);
  const staffIds = staff.map((member) => member.id);
  const [closures, staffAvailability, blackouts] = await Promise.all([
    prisma.clinicClosure.findMany({
      where: {
        isActive: true,
        startDate: { lte: new Date(`${nextDate}T00:00:00.000Z`) },
        endDate: { gte: new Date(`${input.date}T00:00:00.000Z`) },
      },
    }),
    prisma.staffAvailability.findMany({
      where: { staffId: { in: staffIds } },
      orderBy: { startMinute: "asc" },
    }),
    prisma.staffBlackout.findMany({
      where: {
        staffId: { in: staffIds },
        isActive: true,
        startDate: { lte: new Date(`${nextDate}T00:00:00.000Z`) },
        endDate: { gte: new Date(`${input.date}T00:00:00.000Z`) },
      },
    }),
  ]);

  const dayStart = localDateTimeToUtc(input.date, 0, settings.timezone);
  const dayEnd = localDateTimeToUtc(input.date, 1440, settings.timezone);
  if (!dayStart || !dayEnd) return [];

  const paddingMs = 60 * 60 * 1000;
  const busyBookings = await prisma.booking.findMany({
    where: {
      status: "CONFIRMED",
      staffId: { in: staffIds },
      blockedStartsAt: { lt: new Date(dayEnd.getTime() + paddingMs) },
      blockedEndsAt: { gt: new Date(dayStart.getTime() - paddingMs) },
    },
    select: { staffId: true, blockedStartsAt: true, blockedEndsAt: true },
  });

  const now = Date.now();
  const minStartAt = now + settings.leadTimeHours * 60 * 60 * 1000;
  const maxStartAt = now + settings.advanceWindowDays * 24 * 60 * 60 * 1000;

  const closureRanges: Interval[] = closures.map((closure) => ({
    start: localDateTimeToUtc(dateOnlyFromDatabase(closure.startDate), closure.startMinute, settings.timezone),
    end: localDateTimeToUtc(dateOnlyFromDatabase(closure.endDate), closure.endMinute, settings.timezone),
  })).filter((range): range is Interval => Boolean(range.start && range.end));

  const blackoutsByStaff = new Map<string, Interval[]>();
  for (const blackout of blackouts) {
    const start = localDateTimeToUtc(dateOnlyFromDatabase(blackout.startDate), blackout.startMinute, settings.timezone);
    const end = localDateTimeToUtc(dateOnlyFromDatabase(blackout.endDate), blackout.endMinute, settings.timezone);
    if (!start || !end) continue;
    const list = blackoutsByStaff.get(blackout.staffId) ?? [];
    list.push({ start, end });
    blackoutsByStaff.set(blackout.staffId, list);
  }

  // Google Calendar busy-time reads (per connected staff). A failure is treated as "cannot verify",
  // so that staff is omitted rather than offering a possibly conflicting time.
  const calendarBusy = new Map<string, Interval[]>();
  const calendarUnavailable = new Set<string>();
  await Promise.all(
    staff.map(async (member) => {
      const result = await getStaffCalendarBusy(
        member.id,
        new Date(dayStart.getTime() - paddingMs),
        new Date(dayEnd.getTime() + paddingMs),
        settings.timezone,
      );
      if (result.status === "ok") {
        if (result.intervals.length > 0) calendarBusy.set(member.id, result.intervals);
      } else if (result.status === "error") {
        calendarUnavailable.add(member.id);
      }
    }),
  );

  const configuredStaff = new Set(staffAvailability.map((row) => row.staffId));
  const windowsByStaff = new Map<string, MinuteWindow[]>();
  for (const member of staff) {
    if (configuredStaff.has(member.id)) {
      const own = staffAvailability
        .filter((row) => row.staffId === member.id && row.dayOfWeek === weekday)
        .map((row) => ({ startMinute: row.startMinute, endMinute: row.endMinute }));
      windowsByStaff.set(member.id, own);
    } else {
      windowsByStaff.set(
        member.id,
        clinicWindows.map((window) => ({ startMinute: window.startMinute, endMinute: window.endMinute })),
      );
    }
  }

  const slots = new Map<string, AvailableSlot>();
  const slotInterval = settings.slotIntervalMinutes || BOOKING_SLOT_INTERVAL_MINUTES;
  const overlaps = (leftStart: Date, leftEnd: Date, rightStart: Date, rightEnd: Date) =>
    leftStart < rightEnd && rightStart < leftEnd;

  for (const member of staff) {
    if (calendarUnavailable.has(member.id)) continue;
    const memberBlackouts = blackoutsByStaff.get(member.id) ?? [];
    const memberBookings = busyBookings.filter((booking) => booking.staffId === member.id);
    const memberCalendarBusy = calendarBusy.get(member.id) ?? [];
    const memberWindows = windowsByStaff.get(member.id) ?? [];

    // Intersect the therapist's windows with the clinic's open hours.
    const effectiveWindows: MinuteWindow[] = [];
    for (const staffWindow of memberWindows) {
      for (const clinicWindow of clinicWindows) {
        const startMinute = Math.max(staffWindow.startMinute, clinicWindow.startMinute);
        const endMinute = Math.min(staffWindow.endMinute, clinicWindow.endMinute);
        if (startMinute < endMinute) effectiveWindows.push({ startMinute, endMinute });
      }
    }

    for (const window of effectiveWindows) {
      const opening = localDateTimeToUtc(input.date, window.startMinute, settings.timezone);
      const closing = localDateTimeToUtc(input.date, window.endMinute, settings.timezone);
      if (!opening || !closing) continue;

      const earliestLocalStart = window.startMinute + service.bufferBeforeMinutes;
      const firstSlotStart = Math.ceil(earliestLocalStart / slotInterval) * slotInterval;
      const latestLocalStart = window.endMinute - durationMinutes - service.bufferAfterMinutes;

      for (let startMinute = firstSlotStart; startMinute <= latestLocalStart; startMinute += slotInterval) {
        const startsAt = localDateTimeToUtc(input.date, startMinute, settings.timezone);
        if (!startsAt) continue;
        if (startsAt.getTime() < minStartAt || startsAt.getTime() > maxStartAt) continue;

        const endsAt = new Date(startsAt.getTime() + durationMinutes * 60 * 1000);
        const blockedStartsAt = new Date(startsAt.getTime() - service.bufferBeforeMinutes * 60 * 1000);
        const blockedEndsAt = new Date(endsAt.getTime() + service.bufferAfterMinutes * 60 * 1000);

        if (blockedStartsAt < opening || blockedEndsAt > closing) continue;
        if (closureRanges.some((range) => overlaps(blockedStartsAt, blockedEndsAt, range.start, range.end))) continue;
        if (memberBlackouts.some((range) => overlaps(blockedStartsAt, blockedEndsAt, range.start, range.end))) continue;
        if (memberBookings.some((booking) => overlaps(blockedStartsAt, blockedEndsAt, booking.blockedStartsAt, booking.blockedEndsAt))) continue;
        if (memberCalendarBusy.some((range) => overlaps(blockedStartsAt, blockedEndsAt, range.start, range.end))) continue;

        const key = startsAt.toISOString();
        const existing = slots.get(key);
        if (existing) {
          existing.availableStaff.push({ id: member.id, displayName: member.displayName });
        } else {
          slots.set(key, {
            startsAt: key,
            endsAt: endsAt.toISOString(),
            timeLabel: formatTimeInTimeZone(startsAt, settings.timezone),
            availableStaff: [{ id: member.id, displayName: member.displayName }],
          });
        }
      }
    }
  }

  return [...slots.values()].sort((left, right) => left.startsAt.localeCompare(right.startsAt));
}
