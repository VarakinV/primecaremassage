import {
  BookingStatus,
  EmailNotificationType,
  Prisma,
} from "@/generated/prisma/client";
import { prisma } from "@/lib/db/prisma";
import { clientBookingReminder, deliverBookingEmail } from "@/lib/modules/booking/booking-emails";
import { getClinicSettings } from "@/lib/modules/clinic/clinic-config";

const REMINDER_TYPES = [
  EmailNotificationType.BOOKING_REMINDER_24H,
  EmailNotificationType.BOOKING_REMINDER_2H,
];
const MAX_ATTEMPTS = 3;
const RETRY_LOOKBACK_MS = 7 * 24 * 60 * 60 * 1000;
const HOUR_MS = 60 * 60 * 1000;

function isUniqueViolation(error: unknown) {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
}

export function reminderDue(input: {
  startsAt: Date;
  createdAt: Date;
  now: Date;
  window: "24h" | "2h";
}) {
  const untilStart = input.startsAt.getTime() - input.now.getTime();
  if (untilStart <= 0) return false;
  if (input.window === "24h") {
    // Only if the booking was made at least 24h ahead; never once inside the 2h window.
    return (
      untilStart <= 24 * HOUR_MS &&
      untilStart > 2 * HOUR_MS &&
      input.createdAt.getTime() <= input.startsAt.getTime() - 24 * HOUR_MS
    );
  }
  // 2h reminder: only if booked at least 2h ahead.
  return untilStart <= 2 * HOUR_MS && input.createdAt.getTime() <= input.startsAt.getTime() - 2 * HOUR_MS;
}

/**
 * Client appointment reminders. 24h and 2h before the start; the 24h reminder is
 * skipped when the booking was made less than 24h ahead (and the 2h reminder is
 * skipped when made less than 2h ahead). Client recipients only.
 */
export async function processBookingReminders() {
  const now = new Date();
  const settings = await getClinicSettings();
  const in2h = new Date(now.getTime() + 2 * HOUR_MS);
  const in24h = new Date(now.getTime() + 24 * HOUR_MS);

  const candidateSelect = {
    id: true,
    clientProfileId: true,
    clientEmailSnapshot: true,
    startsAt: true,
    createdAt: true,
  } as const;

  const [due24, due2] = await Promise.all([
    prisma.booking.findMany({
      where: {
        status: BookingStatus.CONFIRMED,
        startsAt: { gt: in2h, lte: in24h },
        notifications: { none: { type: EmailNotificationType.BOOKING_REMINDER_24H } },
      },
      select: candidateSelect,
    }),
    prisma.booking.findMany({
      where: {
        status: BookingStatus.CONFIRMED,
        startsAt: { gt: now, lte: in2h },
        notifications: { none: { type: EmailNotificationType.BOOKING_REMINDER_2H } },
      },
      select: candidateSelect,
    }),
  ]);

  let created = 0;

  for (const booking of due24) {
    if (!reminderDue({ startsAt: booking.startsAt, createdAt: booking.createdAt, now, window: "24h" })) continue;
    try {
      await prisma.emailNotificationLog.create({
        data: {
          type: EmailNotificationType.BOOKING_REMINDER_24H,
          recipientEmail: booking.clientEmailSnapshot,
          bookingId: booking.id,
          clientProfileId: booking.clientProfileId,
        },
      });
      created += 1;
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
    }
  }

  for (const booking of due2) {
    if (!reminderDue({ startsAt: booking.startsAt, createdAt: booking.createdAt, now, window: "2h" })) continue;
    try {
      await prisma.emailNotificationLog.create({
        data: {
          type: EmailNotificationType.BOOKING_REMINDER_2H,
          recipientEmail: booking.clientEmailSnapshot,
          bookingId: booking.id,
          clientProfileId: booking.clientProfileId,
        },
      });
      created += 1;
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
    }
  }

  const pending = await prisma.emailNotificationLog.findMany({
    where: {
      type: { in: REMINDER_TYPES },
      status: { in: ["PENDING", "FAILED"] },
      attempts: { lt: MAX_ATTEMPTS },
      bookingId: { not: null },
      createdAt: { gte: new Date(now.getTime() - RETRY_LOOKBACK_MS) },
    },
    orderBy: { createdAt: "asc" },
    take: 50,
    include: {
      booking: { include: { taxSnapshots: { orderBy: { createdAt: "asc" } } } },
    },
  });

  let sent = 0;
  let failed = 0;
  let skipped = 0;

  for (const log of pending) {
    const booking = log.booking;
    if (!booking || booking.status !== BookingStatus.CONFIRMED) {
      skipped += 1;
      continue;
    }
    if (booking.startsAt.getTime() <= now.getTime()) {
      skipped += 1;
      continue;
    }

    const window = log.type === EmailNotificationType.BOOKING_REMINDER_24H ? "24h" : "2h";
    if (!reminderDue({ startsAt: booking.startsAt, createdAt: booking.createdAt, now, window })) {
      skipped += 1;
      continue;
    }

    const delivered = await deliverBookingEmail(log.id, clientBookingReminder(booking, settings, window));
    if (delivered) sent += 1;
    else failed += 1;
  }

  return { created, sent, failed, skipped };
}
