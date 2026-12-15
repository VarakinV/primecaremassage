import { Prisma, type CalendarSyncAction } from "@/generated/prisma/client";
import { prisma } from "@/lib/db/prisma";
import { getClinicSettings } from "@/lib/modules/clinic/clinic-config";
import {
  createStaffCalendarEvent,
  deleteStaffCalendarEvent,
  GoogleCalendarApiError,
  updateStaffCalendarEvent,
} from "@/lib/modules/integrations/google/google-calendar";
import { siteConfig } from "@/lib/site-config";

const MAX_ATTEMPTS = 6;

function isUniqueViolation(error: unknown) {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
}

export async function enqueueCalendarSync(
  tx: Prisma.TransactionClient,
  input: { bookingId: string; staffId: string; action: CalendarSyncAction },
) {
  const [integration, mapping] = await Promise.all([
    tx.staffCalendarIntegration.findUnique({ where: { staffId: input.staffId }, select: { id: true } }),
    tx.bookingCalendarEvent.findUnique({
      where: { bookingId_staffId: { bookingId: input.bookingId, staffId: input.staffId } },
      select: { id: true },
    }),
  ]);
  if (!integration && !mapping) return;

  // Collapse any pending create/update so we never produce duplicate events.
  await tx.calendarSyncJob.deleteMany({
    where: {
      bookingId: input.bookingId,
      staffId: input.staffId,
      status: { in: ["PENDING", "RETRY_SCHEDULED"] },
      action: { in: ["CREATE", "UPDATE"] },
    },
  });
  await tx.calendarSyncJob.create({
    data: { bookingId: input.bookingId, staffId: input.staffId, action: input.action },
  });
}

async function runJob(job: {
  id: string;
  bookingId: string;
  staffId: string;
  action: CalendarSyncAction;
}) {
  const booking = await prisma.booking.findUnique({ where: { id: job.bookingId } });
  const mapping = await prisma.bookingCalendarEvent.findUnique({
    where: { bookingId_staffId: { bookingId: job.bookingId, staffId: job.staffId } },
  });

  if (!booking) {
    if (mapping) await prisma.bookingCalendarEvent.delete({ where: { id: mapping.id } });
    return;
  }

  const integration = await prisma.staffCalendarIntegration.findUnique({ where: { staffId: job.staffId } });
  if (!integration || integration.status !== "CONNECTED") {
    if (job.action === "DELETE" && mapping) {
      await prisma.bookingCalendarEvent.delete({ where: { id: mapping.id } });
    }
    return;
  }

  if (job.action === "DELETE" || booking.status === "CANCELLED") {
    if (mapping) {
      await deleteStaffCalendarEvent(job.staffId, mapping.eventId);
      await prisma.bookingCalendarEvent.delete({ where: { id: mapping.id } });
    }
    return;
  }

  if (booking.status !== "CONFIRMED") return;

  const settings = await getClinicSettings();
  const eventInput = {
    summary: `${booking.serviceNameSnapshot} — ${booking.clientNameSnapshot}`,
    description: `Booking ${booking.bookingNumber}`,
    location: siteConfig.address.full,
    startIso: booking.startsAt.toISOString(),
    endIso: booking.endsAt.toISOString(),
    timeZone: settings.timezone,
  };

  if (mapping) {
    const result = await updateStaffCalendarEvent(job.staffId, mapping.eventId, eventInput);
    await prisma.bookingCalendarEvent.update({
      where: { id: mapping.id },
      data: { eventId: result.id, htmlLink: result.htmlLink, lastSyncedAt: new Date() },
    });
    return;
  }

  try {
    const result = await createStaffCalendarEvent(job.staffId, eventInput);
    await prisma.bookingCalendarEvent.create({
      data: {
        bookingId: booking.id,
        staffId: job.staffId,
        eventId: result.id,
        htmlLink: result.htmlLink,
      },
    });
  } catch (error) {
    if (!isUniqueViolation(error)) throw error;
    const existing = await prisma.bookingCalendarEvent.findUnique({
      where: { bookingId_staffId: { bookingId: booking.id, staffId: job.staffId } },
    });
    if (existing) {
      const result = await updateStaffCalendarEvent(job.staffId, existing.eventId, eventInput);
      await prisma.bookingCalendarEvent.update({
        where: { id: existing.id },
        data: { eventId: result.id, htmlLink: result.htmlLink, lastSyncedAt: new Date() },
      });
    }
  }
}

export async function processCalendarSyncJobs(limit = 10) {
  const jobs = await prisma.calendarSyncJob.findMany({
    where: {
      status: { in: ["PENDING", "RETRY_SCHEDULED"] },
      nextAttemptAt: { lte: new Date() },
    },
    orderBy: { createdAt: "asc" },
    take: limit,
    select: { id: true, bookingId: true, staffId: true, action: true, attempts: true },
  });

  let synced = 0;
  let failed = 0;

  for (const job of jobs) {
    const claimed = await prisma.calendarSyncJob.updateMany({
      where: { id: job.id, status: { in: ["PENDING", "RETRY_SCHEDULED"] } },
      data: { status: "PROCESSING" },
    });
    if (claimed.count === 0) continue;

    try {
      await runJob(job);
      await prisma.calendarSyncJob.update({
        where: { id: job.id },
        data: { status: "SYNCED", lastError: null },
      });
      synced += 1;
    } catch (error) {
      const message = error instanceof Error ? error.message.slice(0, 240) : "unknown error";
      const needsReconnect = error instanceof GoogleCalendarApiError && error.needsReconnect;
      const attempts = job.attempts + 1;
      const terminal = needsReconnect || attempts >= MAX_ATTEMPTS;
      await prisma.calendarSyncJob.update({
        where: { id: job.id },
        data: {
          status: terminal ? "FAILED" : "RETRY_SCHEDULED",
          attempts,
          lastError: message,
          nextAttemptAt: new Date(Date.now() + Math.min(2 ** attempts, 60) * 60_000),
        },
      });
      failed += 1;
    }
  }

  return { processed: jobs.length, synced, failed };
}

export async function processCalendarSyncForBooking(bookingId: string) {
  const jobs = await prisma.calendarSyncJob.findMany({
    where: { bookingId, status: { in: ["PENDING", "RETRY_SCHEDULED"] } },
    select: { id: true },
  });
  if (jobs.length === 0) return { processed: 0, synced: 0, failed: 0 };
  return processCalendarSyncJobs(20);
}
