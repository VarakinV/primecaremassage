import {
  BookingStatus,
  BookingTherapistSelection,
  EmailNotificationType,
} from "@/generated/prisma/client";
import { CONTACT_INBOX } from "@/lib/contact";
import { prisma } from "@/lib/db/prisma";
import { recordAuditEvent } from "@/lib/modules/audit/audit-log";
import { clientBookingCancellation, clientBookingUpdated, clinicCancellationNotification, deliverBookingEmail, staffCancellationNotification } from "@/lib/modules/booking/booking-emails";
import { BookingConflictError, BookingRuleError, hashManageToken, isBookingOverlapError } from "@/lib/modules/booking/shared";
import { enqueueCalendarSync, processCalendarSyncForBooking } from "@/lib/modules/integrations/google/calendar-sync";
import { getClinicSettings } from "@/lib/modules/clinic/clinic-config";

export type BookingListItem = Awaited<ReturnType<typeof listAdminBookings>>[number];

export async function listAdminBookings() {
  return prisma.booking.findMany({
    orderBy: { startsAt: "desc" },
    include: {
      clientProfile: { select: { firstName: true, lastName: true, email: true, phone: true } },
      staff: { select: { displayName: true } },
      service: { select: { name: true } },
    },
  });
}

export async function getAdminBooking(id: string) {
  return prisma.booking.findUnique({
    where: { id },
    include: {
      clientProfile: { select: { id: true, firstName: true, lastName: true, email: true, phone: true } },
      staff: { select: { id: true, displayName: true, isActive: true } },
      service: { select: { id: true, name: true, durationMinutes: true, priceCad: true } },
      taxSnapshots: { orderBy: { createdAt: "asc" } },
      statusHistory: { orderBy: { createdAt: "asc" }, include: { changedBy: { select: { name: true, email: true } } } },
      notifications: { orderBy: { createdAt: "desc" }, select: { type: true, status: true, recipientEmail: true, sentAt: true, lastErrorCode: true } },
    },
  });
}

export async function listClientBookings(clientProfileId: string) {
  return prisma.booking.findMany({
    where: { clientProfileId },
    orderBy: { startsAt: "desc" },
    include: { staff: { select: { displayName: true } } },
  });
}

export async function getGuestBookingByToken(token: string) {
  if (!token || token.length > 256) return null;
  const booking = await prisma.booking.findUnique({
    where: { manageTokenHash: hashManageToken(token) },
    include: { taxSnapshots: { orderBy: { createdAt: "asc" } } },
  });
  if (!booking || !booking.manageLinkExpiresAt || booking.manageLinkExpiresAt <= new Date()) return null;
  return booking;
}

export async function getBookingByConfirmationToken(token: string) {
  if (!token || token.length > 256) return null;
  const record = await prisma.bookingConfirmation.findUnique({
    where: { tokenHash: hashManageToken(token) },
    include: {
      booking: { include: { taxSnapshots: { orderBy: { createdAt: "asc" } } } },
    },
  });
  if (!record || record.expiresAt <= new Date()) return null;
  return record.booking;
}

export async function cancelGuestBooking(token: string, reason?: string) {
  if (!token || token.length > 256) throw new BookingRuleError("This manage link is invalid or has expired.");
  return cancelBooking({ manageTokenHash: hashManageToken(token), reason, actorUserId: null, enforceClientPolicy: true });
}

export async function cancelClientBooking(clientProfileId: string, bookingId: string, actorUserId: string) {
  return cancelBooking({ clientProfileId, bookingId, actorUserId, enforceClientPolicy: true });
}

export async function cancelAdminBooking(bookingId: string, actorUserId: string, reason?: string) {
  return cancelBooking({ bookingId, actorUserId, reason, enforceClientPolicy: false });
}

export async function updateBookingStatus(actorUserId: string, bookingId: string, newStatus: BookingStatus) {
  if (newStatus === BookingStatus.CANCELLED) {
    throw new BookingRuleError("Only confirmed, completed, or no-show can be set here.");
  }

  return prisma.$transaction(async (tx) => {
    const booking = await tx.booking.findUnique({
      where: { id: bookingId },
      select: { id: true, status: true },
    });
    if (!booking) throw new BookingRuleError("This booking no longer exists.");
    if (booking.status === BookingStatus.CANCELLED) {
      throw new BookingRuleError("Cancelled bookings cannot be reopened. Create a new booking instead.");
    }
    if (booking.status === newStatus) return { unchanged: true };

    await tx.booking.update({
      where: { id: bookingId },
      data: {
        status: newStatus,
        statusHistory: {
          create: {
            previousStatus: booking.status,
            newStatus,
            changedByUserId: actorUserId,
          },
        },
      },
    });

    await recordAuditEvent(
      {
        actorUserId,
        action: "booking.status_changed",
        targetType: "Booking",
        targetId: bookingId,
        metadata: { from: booking.status, to: newStatus },
      },
      tx,
    );

    return { unchanged: false };
  });
}

async function cancelBooking(input: {
  bookingId?: string;
  manageTokenHash?: string;
  clientProfileId?: string;
  actorUserId: string | null;
  reason?: string;
  enforceClientPolicy: boolean;
}) {
  const settings = await getClinicSettings();
  const now = new Date();

  const result = await prisma.$transaction(async (tx) => {
    const booking = input.bookingId
      ? await tx.booking.findUnique({
          where: { id: input.bookingId },
          include: { taxSnapshots: true, staff: { include: { user: { select: { email: true } } } } },
        })
      : input.manageTokenHash
        ? await tx.booking.findUnique({
            where: { manageTokenHash: input.manageTokenHash },
            include: { taxSnapshots: true, staff: { include: { user: { select: { email: true } } } } },
          })
        : null;

    if (!booking || booking.status !== BookingStatus.CONFIRMED) {
      throw new BookingConflictError("This booking is no longer available to cancel.");
    }
    if (input.clientProfileId && booking.clientProfileId !== input.clientProfileId) {
      throw new BookingRuleError("You do not have permission to cancel this booking.");
    }
    if (input.manageTokenHash && (!booking.manageLinkExpiresAt || booking.manageLinkExpiresAt <= now)) {
      throw new BookingRuleError("This manage link is invalid or has expired.");
    }
    if (input.enforceClientPolicy) {
      const cutoff = booking.startsAt.getTime() - settings.cancellationCutoffHours * 60 * 60 * 1000;
      if (now.getTime() >= cutoff) {
        throw new BookingRuleError("Online cancellation has closed. Please contact the clinic.");
      }
    }

    const updated = await tx.booking.update({
      where: { id: booking.id },
      data: {
        status: BookingStatus.CANCELLED,
        cancelledAt: now,
        cancelledByUserId: input.actorUserId,
        cancellationReason: input.reason?.trim() || null,
        statusHistory: {
          create: {
            previousStatus: BookingStatus.CONFIRMED,
            newStatus: BookingStatus.CANCELLED,
            changedByUserId: input.actorUserId,
            reason: input.reason?.trim() || null,
          },
        },
      },
      include: { taxSnapshots: true },
    });

    const [clientNotification, clinicNotification, staffNotification] = await Promise.all([
      tx.emailNotificationLog.create({
        data: {
          type: EmailNotificationType.BOOKING_CANCELLATION,
          recipientEmail: booking.clientEmailSnapshot,
          bookingId: booking.id,
          clientProfileId: booking.clientProfileId,
        },
        select: { id: true, type: true, recipientEmail: true },
      }),
      tx.emailNotificationLog.create({
        data: {
          type: EmailNotificationType.CLINIC_CANCELLATION,
          recipientEmail: CONTACT_INBOX,
          bookingId: booking.id,
          clientProfileId: booking.clientProfileId,
        },
        select: { id: true, type: true, recipientEmail: true },
      }),
      tx.emailNotificationLog.create({
        data: {
          type: EmailNotificationType.STAFF_CANCELLATION,
          recipientEmail: booking.staff.user.email,
          bookingId: booking.id,
        },
        select: { id: true, type: true, recipientEmail: true },
      }),
    ]);

    await enqueueCalendarSync(tx, { bookingId: booking.id, staffId: booking.staffId, action: "DELETE" });

    await recordAuditEvent(
      {
        actorUserId: input.actorUserId,
        action: "booking.cancelled",
        targetType: "Booking",
        targetId: booking.id,
        metadata: { bookingNumber: booking.bookingNumber, cancelledBy: input.actorUserId ? "user" : "manage-link" },
      },
      tx,
    );
    return { booking: updated, notifications: [clientNotification, clinicNotification, staffNotification] };
  });

  let emailsDelivered = true;
  for (const notification of result.notifications) {
    const message =
      notification.type === EmailNotificationType.BOOKING_CANCELLATION
        ? clientBookingCancellation(result.booking, settings, notification.recipientEmail)
        : notification.type === EmailNotificationType.STAFF_CANCELLATION
          ? staffCancellationNotification(result.booking, settings, notification.recipientEmail)
          : clinicCancellationNotification(result.booking, settings, notification.recipientEmail);
    emailsDelivered = (await deliverBookingEmail(notification.id, message)) && emailsDelivered;
  }

  try {
    await processCalendarSyncForBooking(result.booking.id);
  } catch (error) {
    console.error("Calendar sync after cancellation failed", error instanceof Error ? error.name : "unknown error");
  }

  return { bookingNumber: result.booking.bookingNumber, emailsDelivered };
}

export async function reassignBookingStaff(actorUserId: string, bookingId: string, staffId: string) {
  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    select: {
      id: true,
      status: true,
      serviceId: true,
      staffId: true,
      genderPreference: true,
      clientProfileId: true,
      clientEmailSnapshot: true,
      blockedStartsAt: true,
      blockedEndsAt: true,
    },
  });
  if (!booking || booking.status !== BookingStatus.CONFIRMED) {
    throw new BookingConflictError("Only confirmed bookings can be reassigned.");
  }
  if (booking.staffId === staffId) return { emailsDelivered: true, unchanged: true };

  const staff = await prisma.staffProfile.findUnique({
    where: { id: staffId },
    select: { id: true, displayName: true, gender: true, isActive: true },
  });
  if (!staff?.isActive) throw new BookingConflictError("That therapist is inactive or no longer exists.");
  if (booking.genderPreference !== "ANY" && staff.gender !== booking.genderPreference) {
    throw new BookingRuleError("That therapist does not match the client's gender preference.");
  }
  const assignment = await prisma.staffService.findUnique({
    where: { staffId_serviceId: { staffId, serviceId: booking.serviceId } },
    select: { staffId: true },
  });
  if (!assignment) throw new BookingRuleError("That therapist is not assigned to this service.");

  const overlap = await prisma.booking.findFirst({
    where: {
      status: BookingStatus.CONFIRMED,
      staffId,
      id: { not: booking.id },
      blockedStartsAt: { lt: booking.blockedEndsAt },
      blockedEndsAt: { gt: booking.blockedStartsAt },
    },
    select: { id: true },
  });
  if (overlap) throw new BookingConflictError("That therapist already has an overlapping booking.");

  try {
    const result = await prisma.$transaction(async (tx) => {
      await tx.booking.update({
        where: { id: booking.id },
        data: { staffId, staffNameSnapshot: staff.displayName, therapistSelection: BookingTherapistSelection.SPECIFIC },
      });
      await enqueueCalendarSync(tx, { bookingId: booking.id, staffId: booking.staffId, action: "DELETE" });
      await enqueueCalendarSync(tx, { bookingId: booking.id, staffId, action: "CREATE" });
      const updated = await tx.booking.findUniqueOrThrow({
        where: { id: booking.id },
        include: { taxSnapshots: true },
      });
      const notification = await tx.emailNotificationLog.create({
        data: {
          type: EmailNotificationType.BOOKING_UPDATED,
          recipientEmail: booking.clientEmailSnapshot,
          bookingId: booking.id,
          clientProfileId: booking.clientProfileId,
        },
        select: { id: true },
      });
      await recordAuditEvent(
        {
          actorUserId,
          action: "booking.staff.reassigned",
          targetType: "Booking",
          targetId: booking.id,
          metadata: { previousStaffId: booking.staffId, staffId },
        },
        tx,
      );
      return { updated, notificationId: notification.id };
    });
    const settings = await getClinicSettings();
    const emailsDelivered = await deliverBookingEmail(
      result.notificationId,
      clientBookingUpdated(result.updated, settings, booking.clientEmailSnapshot),
    );
    try {
      await processCalendarSyncForBooking(booking.id);
    } catch (error) {
      console.error("Calendar sync after reassignment failed", error instanceof Error ? error.name : "unknown error");
    }
    return { emailsDelivered, unchanged: false };
  } catch (error) {
    if (error instanceof BookingConflictError || error instanceof BookingRuleError) throw error;
    if (isBookingOverlapError(error)) {
      throw new BookingConflictError("That therapist was just booked for this time. Choose another therapist.");
    }
    throw error;
  }
}
