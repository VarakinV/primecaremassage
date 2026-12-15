import { z } from "zod";

import { prisma } from "@/lib/db/prisma";

const timePattern = /^([01]\d|2[0-3]):[0-5]\d$/;

function timeToMinute(value: string) {
  const [hours, minutes] = value.split(":").map(Number);
  return hours * 60 + minutes;
}

export class StaffPortalError extends Error {}

export async function getStaffProfileForUser(userId: string) {
  return prisma.staffProfile.findUnique({
    where: { userId },
    include: {
      user: { select: { email: true } },
      services: { include: { service: { select: { id: true, name: true, isActive: true } } } },
    },
  });
}

export type CurrentStaff = NonNullable<Awaited<ReturnType<typeof getStaffProfileForUser>>>;

export function currentTimestampMs() {
  return Date.now();
}

export function splitStaffBookings<T extends { status: string; startsAt: Date }>(bookings: T[]) {
  const now = Date.now();
  const upcoming = bookings
    .filter((booking) => booking.status === "CONFIRMED" && booking.startsAt.getTime() >= now)
    .sort((left, right) => left.startsAt.getTime() - right.startsAt.getTime());
  const past = bookings.filter((booking) => booking.status !== "CONFIRMED" || booking.startsAt.getTime() < now);
  return { upcoming, past };
}

export async function listStaffBookings(staffId: string) {
  return prisma.booking.findMany({
    where: { staffId },
    orderBy: { startsAt: "desc" },
    select: {
      id: true,
      bookingNumber: true,
      status: true,
      startsAt: true,
      endsAt: true,
      durationMinutesSnapshot: true,
      serviceNameSnapshot: true,
      clientNameSnapshot: true,
      clientEmailSnapshot: true,
    },
  });
}

export async function getStaffBooking(staffId: string, bookingId: string) {
  return prisma.booking.findFirst({
    where: { id: bookingId, staffId },
    select: {
      id: true,
      bookingNumber: true,
      status: true,
      startsAt: true,
      endsAt: true,
      durationMinutesSnapshot: true,
      serviceNameSnapshot: true,
      clientNameSnapshot: true,
      clientEmailSnapshot: true,
      clientPhoneSnapshot: true,
      createdAt: true,
    },
  });
}

export async function listStaffAvailability(staffId: string) {
  return prisma.staffAvailability.findMany({
    where: { staffId },
    orderBy: [{ dayOfWeek: "asc" }, { startMinute: "asc" }],
  });
}

export const availabilityInputSchema = z
  .array(
    z.object({
      dayOfWeek: z.coerce.number().int().min(0, "Invalid weekday").max(6, "Invalid weekday"),
      start: z.string().regex(timePattern, "Enter a valid start time"),
      end: z.string().regex(timePattern, "Enter a valid end time"),
    }),
  )
  .max(50, "Too many availability windows")
  .superRefine((windows, context) => {
    windows.forEach((window, index) => {
      const start = timeToMinute(window.start);
      const end = timeToMinute(window.end);
      if (end <= start) {
        context.addIssue({
          code: "custom",
          path: [index, "end"],
          message: "End time must be after start time",
        });
      }
    });
    const byDay = new Map<number, Array<{ start: number; end: number }>>();
    windows.forEach((window, index) => {
      const list = byDay.get(window.dayOfWeek) ?? [];
      const start = timeToMinute(window.start);
      const end = timeToMinute(window.end);
      if (end > start) {
        for (const existing of list) {
          if (start < existing.end && existing.start < end) {
            context.addIssue({
              code: "custom",
              path: [index, "start"],
              message: "This window overlaps another on the same day",
            });
            break;
          }
        }
        list.push({ start, end });
        byDay.set(window.dayOfWeek, list);
      }
    });
  });

export type AvailabilityInput = z.infer<typeof availabilityInputSchema>;

export async function replaceStaffAvailability(staffId: string, windows: AvailabilityInput) {
  await prisma.$transaction([
    prisma.staffAvailability.deleteMany({ where: { staffId } }),
    prisma.staffAvailability.createMany({
      data: windows.map((window) => ({
        staffId,
        dayOfWeek: window.dayOfWeek,
        startMinute: timeToMinute(window.start),
        endMinute: timeToMinute(window.end),
      })),
    }),
  ]);
}

export const blackoutInputSchema = z
  .object({
    name: z.string().trim().max(120, "Name is too long").optional(),
    startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Enter a valid start date"),
    start: z.string().regex(timePattern, "Enter a valid start time"),
    endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Enter a valid end date"),
    end: z.string().regex(timePattern, "Enter a valid end time"),
  })
  .refine((value) => value.endDate > value.startDate || (value.endDate === value.startDate && timeToMinute(value.end) > timeToMinute(value.start)), {
    message: "End must be after start",
    path: ["end"],
  });

export type BlackoutInput = z.infer<typeof blackoutInputSchema>;

export async function listStaffBlackouts(staffId: string) {
  return prisma.staffBlackout.findMany({
    where: { staffId },
    orderBy: [{ startDate: "asc" }, { startMinute: "asc" }],
  });
}

export async function createStaffBlackout(staffId: string, input: BlackoutInput) {
  return prisma.staffBlackout.create({
    data: {
      staffId,
      name: input.name?.trim() || null,
      startDate: new Date(`${input.startDate}T00:00:00.000Z`),
      startMinute: timeToMinute(input.start),
      endDate: new Date(`${input.endDate}T00:00:00.000Z`),
      endMinute: timeToMinute(input.end),
      isActive: true,
    },
  });
}

export async function setStaffBlackoutActive(staffId: string, id: string, isActive: boolean) {
  const result = await prisma.staffBlackout.updateMany({ where: { id, staffId }, data: { isActive } });
  if (result.count === 0) throw new StaffPortalError("This time off entry was not found.");
}

export async function deleteStaffBlackout(staffId: string, id: string) {
  const result = await prisma.staffBlackout.deleteMany({ where: { id, staffId } });
  if (result.count === 0) throw new StaffPortalError("This time off entry was not found.");
}

export async function getStaffCalendarStatus(staffId: string) {
  const integration = await prisma.staffCalendarIntegration.findUnique({
    where: { staffId },
    select: {
      accountEmail: true,
      status: true,
      scope: true,
      lastSyncedAt: true,
      lastError: true,
      createdAt: true,
    },
  });
  return integration;
}
