import { randomBytes } from "node:crypto";

import {
  BookingGenderPreference,
  BookingStatus,
  BookingTherapistSelection,
  EmailNotificationType,
} from "@/generated/prisma/client";
import { CONTACT_INBOX } from "@/lib/contact";
import { prisma } from "@/lib/db/prisma";
import { getClinicSettings } from "@/lib/modules/clinic/clinic-config";
import { prepareClientInvitation, recordClientInvitationSent, revokeUndeliveredClientInvitation } from "@/lib/modules/clients/client-invitations";
import { recordAuditEvent } from "@/lib/modules/audit/audit-log";
import { buildClientInvitationEmail } from "@/lib/modules/notifications/client-invitation-email";
import { getAvailableSlots } from "@/lib/modules/booking/availability";
import { clientBookingConfirmation, clinicNewBookingNotification, deliverBookingEmail, staffNewBookingNotification, type BookingEmailSnapshot } from "@/lib/modules/booking/booking-emails";
import { clinicLocalParts } from "@/lib/modules/booking/clinic-time";
import { enqueueCalendarSync, processCalendarSyncForBooking } from "@/lib/modules/integrations/google/calendar-sync";
import { calculateBookingPrice } from "@/lib/modules/booking/pricing";
import { BookingConflictError, BookingRuleError, hashManageToken, isBookingOverlapError } from "@/lib/modules/booking/shared";
import type { GuestContact } from "@/lib/modules/booking/validation";

export type BookingSlotRequest = {
  serviceId: string;
  durationId?: string | null;
  startsAt: string;
  therapistSelection: BookingTherapistSelection;
  staffId?: string | null;
  genderPreference: BookingGenderPreference;
};

type ResolvedSlot = {
  startsAt: Date;
  endsAt: Date;
  staffId: string;
};

type BookingSource =
  | { kind: "guest"; contact: GuestContact }
  | { kind: "profile"; clientProfileId: string };

const CONFIRMATION_TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000;

function newBookingNumber(startsAt: Date, timeZone: string) {
  const date = clinicLocalParts(startsAt, timeZone).date.replaceAll("-", "");
  return `PC-${date}-${randomBytes(8).toString("hex").toUpperCase()}`;
}

function manageLinkExpiry(mode: string, days: number | null, startsAt: Date, endsAt: Date, createdAt: Date) {
  if (mode === "APPOINTMENT_END") return endsAt;
  if (mode === "FIXED_DAYS") {
    if (!days || days < 1) throw new BookingRuleError("Client manage-link lifetime is not configured.");
    return new Date(createdAt.getTime() + days * 24 * 60 * 60 * 1000);
  }
  return startsAt;
}

async function resolveSlot(input: BookingSlotRequest): Promise<ResolvedSlot> {
  const startsAt = new Date(input.startsAt);
  if (!Number.isFinite(startsAt.getTime()) || !input.startsAt.endsWith("Z")) {
    throw new BookingRuleError("Choose an available appointment time.");
  }

  const settings = await getClinicSettings();
  if (settings.leadTimeHours === null || settings.advanceWindowDays === null) {
    throw new BookingRuleError("Online booking is not configured yet. Please contact the clinic.");
  }

  const local = clinicLocalParts(startsAt, settings.timezone);
  if (local.second !== 0 || local.minuteOfDay % settings.slotIntervalMinutes !== 0) {
    throw new BookingRuleError("Choose an available appointment time.");
  }
  if (input.therapistSelection === BookingTherapistSelection.SPECIFIC && !input.staffId) {
    throw new BookingRuleError("Choose a therapist.");
  }

  const slots = await getAvailableSlots({
    serviceId: input.serviceId,
    durationId: input.durationId ?? null,
    date: local.date,
    genderPreference: input.genderPreference,
    staffId: input.therapistSelection === BookingTherapistSelection.SPECIFIC ? input.staffId : null,
  });
  const slot = slots.find((candidate) => candidate.startsAt === startsAt.toISOString());
  if (!slot) throw new BookingConflictError("That time is no longer available. Choose another time.");

  const staff = input.therapistSelection === BookingTherapistSelection.SPECIFIC
    ? slot.availableStaff.find((member) => member.id === input.staffId)
    : slot.availableStaff[0];
  if (!staff) throw new BookingConflictError("That therapist is no longer available. Choose another time.");

  return { startsAt, endsAt: new Date(slot.endsAt), staffId: staff.id };
}

async function createBookingRecord(input: {
  slotRequest: BookingSlotRequest;
  source: BookingSource;
  actorUserId: string | null;
}): Promise<{
  booking: BookingEmailSnapshot;
  notifications: Array<{ id: string; type: EmailNotificationType; recipientEmail: string }>;
  rawManageToken: string | null;
  rawConfirmationToken: string;
  isGuest: boolean;
}> {
  const slot = await resolveSlot(input.slotRequest);
  const settings = await getClinicSettings();
  const rawManageToken = input.source.kind === "guest" ? randomBytes(32).toString("base64url") : null;
  const manageTokenHash = rawManageToken ? hashManageToken(rawManageToken) : null;
  const rawConfirmationToken = randomBytes(32).toString("base64url");
  const confirmationTokenHash = hashManageToken(rawConfirmationToken);
  const createdAt = new Date();
  const confirmationExpiresAt = new Date(createdAt.getTime() + CONFIRMATION_TOKEN_TTL_MS);

  try {
    return await prisma.$transaction(async (tx) => {
      const service = await tx.service.findUnique({
        where: { id: input.slotRequest.serviceId },
        include: {
          category: { select: { isActive: true } },
          durations: {
            where: { isActive: true },
            orderBy: [{ sortOrder: "asc" }, { durationMinutes: "asc" }],
            select: { id: true, durationMinutes: true, priceCad: true },
          },
        },
      });
      if (!service || !service.isActive || service.category?.isActive === false) {
        throw new BookingRuleError("This service is no longer available to book.");
      }

      const duration = input.slotRequest.durationId
        ? service.durations.find((candidate) => candidate.id === input.slotRequest.durationId)
        : service.durations[0];
      if (input.slotRequest.durationId && !duration) {
        throw new BookingRuleError("This service duration is no longer available. Choose another.");
      }
      const durationMinutes = duration?.durationMinutes ?? service.durationMinutes;
      const priceCad = duration?.priceCad ?? service.priceCad;
      const serviceDurationId = duration?.id ?? null;

      const staff = await tx.staffProfile.findUnique({
        where: { id: slot.staffId },
        select: {
          id: true,
          displayName: true,
          gender: true,
          isActive: true,
          user: { select: { email: true } },
        },
      });
      if (!staff || !staff.isActive) throw new BookingConflictError("That therapist is no longer available.");
      const assignment = await tx.staffService.findUnique({
        where: { staffId_serviceId: { staffId: staff.id, serviceId: service.id } },
        select: { staffId: true },
      });
      if (!assignment) throw new BookingRuleError("That therapist is not assigned to the selected service.");
      if (
        input.slotRequest.genderPreference !== BookingGenderPreference.ANY &&
        staff.gender !== input.slotRequest.genderPreference
      ) {
        throw new BookingRuleError("That therapist does not match the selected preference.");
      }

      let clientProfile;
      let clientName: string;
      let clientEmail: string;
      let clientPhone: string | null;

      if (input.source.kind === "guest") {
        const email = input.source.contact.email.trim().toLowerCase();
        clientProfile = await tx.clientProfile.findUnique({ where: { email } });
        if (clientProfile?.isActive === false) throw new BookingRuleError("This client profile is inactive.");
        if (!clientProfile) {
          clientProfile = await tx.clientProfile.create({
            data: {
              email,
              firstName: input.source.contact.firstName.trim(),
              lastName: input.source.contact.lastName.trim(),
              phone: input.source.contact.phone.trim(),
            },
          });
        }
        clientName = `${input.source.contact.firstName.trim()} ${input.source.contact.lastName.trim()}`;
        clientEmail = email;
        clientPhone = input.source.contact.phone.trim();
      } else {
        clientProfile = await tx.clientProfile.findUnique({ where: { id: input.source.clientProfileId } });
        if (!clientProfile || !clientProfile.isActive) throw new BookingRuleError("This client profile is not available.");
        clientName = `${clientProfile.firstName} ${clientProfile.lastName}`;
        clientEmail = clientProfile.email;
        clientPhone = clientProfile.phone;
      }

      const taxes = await tx.tax.findMany({ where: { isActive: true }, orderBy: [{ sortOrder: "asc" }, { name: "asc" }] });
      const price = calculateBookingPrice(
        priceCad.toString(),
        taxes.map((tax) => ({ name: tax.name, ratePercent: tax.ratePercent.toString() })),
      );
      const blockedStartsAt = new Date(slot.startsAt.getTime() - service.bufferBeforeMinutes * 60 * 1000);
      const blockedEndsAt = new Date(slot.endsAt.getTime() + service.bufferAfterMinutes * 60 * 1000);
      const bookingNumber = newBookingNumber(slot.startsAt, settings.timezone);
      const manageLinkExpiresAt = rawManageToken
        ? manageLinkExpiry(settings.manageLinkExpiryMode, settings.manageLinkExpiryDays, slot.startsAt, slot.endsAt, createdAt)
        : null;

      const booking = await tx.booking.create({
        data: {
          bookingNumber,
          clientProfileId: clientProfile.id,
          serviceId: service.id,
          serviceDurationId,
          staffId: staff.id,
          createdByUserId: input.actorUserId,
          startsAt: slot.startsAt,
          endsAt: slot.endsAt,
          blockedStartsAt,
          blockedEndsAt,
          status: BookingStatus.CONFIRMED,
          therapistSelection: input.slotRequest.therapistSelection,
          genderPreference: input.slotRequest.genderPreference,
          clientNameSnapshot: clientName,
          clientEmailSnapshot: clientEmail,
          clientPhoneSnapshot: clientPhone,
          serviceNameSnapshot: service.name,
          staffNameSnapshot: staff.displayName,
          durationMinutesSnapshot: durationMinutes,
          priceCadSnapshot: priceCad.toString(),
          bufferBeforeMinutesSnapshot: service.bufferBeforeMinutes,
          bufferAfterMinutesSnapshot: service.bufferAfterMinutes,
          subtotalCad: price.subtotalCad,
          taxTotalCad: price.taxTotalCad,
          totalCad: price.totalCad,
          manageTokenHash,
          manageLinkExpiresAt,
          taxSnapshots: {
            create: price.taxes.map((tax) => ({ name: tax.name, ratePercent: tax.ratePercent, amountCad: tax.amountCad })),
          },
          statusHistory: {
            create: { previousStatus: null, newStatus: BookingStatus.CONFIRMED, changedByUserId: input.actorUserId },
          },
          notifications: {
            create: [
              {
                type: EmailNotificationType.BOOKING_CONFIRMATION,
                recipientEmail: clientEmail,
                clientProfileId: clientProfile.id,
              },
              {
                type: EmailNotificationType.CLINIC_NEW_BOOKING,
                recipientEmail: CONTACT_INBOX,
                clientProfileId: clientProfile.id,
              },
              {
                type: EmailNotificationType.STAFF_NEW_BOOKING,
                recipientEmail: staff.user.email,
              },
            ],
          },
        },
        include: { taxSnapshots: true, notifications: { select: { id: true, type: true, recipientEmail: true } } },
      });

      await recordAuditEvent(
        {
          actorUserId: input.actorUserId,
          action: "booking.created",
          targetType: "Booking",
          targetId: booking.id,
          metadata: { bookingNumber, source: input.source.kind, serviceId: service.id, staffId: staff.id },
        },
        tx,
      );

      await tx.bookingConfirmation.create({
        data: {
          bookingId: booking.id,
          tokenHash: confirmationTokenHash,
          expiresAt: confirmationExpiresAt,
        },
      });

      await enqueueCalendarSync(tx, { bookingId: booking.id, staffId: staff.id, action: "CREATE" });

      return {
        booking,
        notifications: booking.notifications,
        rawManageToken,
        rawConfirmationToken,
        isGuest: input.source.kind === "guest",
      };
    });
  } catch (error) {
    if (error instanceof BookingConflictError || error instanceof BookingRuleError) throw error;
    if (isBookingOverlapError(error)) {
      throw new BookingConflictError("That time was just booked. Choose another time.");
    }
    throw error;
  }
}

function manageUrl(token: string) {
  const origin = process.env.BETTER_AUTH_URL ?? process.env.NEXT_PUBLIC_SITE_URL;
  if (!origin) throw new BookingRuleError("The site URL is not configured.");
  const url = new URL("/book/manage", origin);
  url.searchParams.set("token", token);
  return url.toString();
}

async function sendBookingCreationEmails(result: Awaited<ReturnType<typeof createBookingRecord>>) {
  const settings = await getClinicSettings();
  const booking = result.booking;
  const confirmation = result.notifications.find((notification) => notification.type === EmailNotificationType.BOOKING_CONFIRMATION);
  const clinicAlert = result.notifications.find((notification) => notification.type === EmailNotificationType.CLINIC_NEW_BOOKING);
  const staffAlert = result.notifications.find((notification) => notification.type === EmailNotificationType.STAFF_NEW_BOOKING);
  let delivered = true;

  if (confirmation) {
    const link = result.rawManageToken
      ? manageUrl(result.rawManageToken)
      : `${process.env.NEXT_PUBLIC_SITE_URL ?? process.env.BETTER_AUTH_URL ?? ""}/account`;
    delivered = (await deliverBookingEmail(
      confirmation.id,
      clientBookingConfirmation(booking, settings, link),
    )) && delivered;
  }

  if (result.isGuest) {
    try {
      const invitation = await prepareClientInvitation(null, booking.clientProfileId, false);
      if (invitation.kind === "invitation") {
        const log = await prisma.emailNotificationLog.create({
          data: {
            type: EmailNotificationType.CLIENT_INVITATION,
            recipientEmail: invitation.email,
            bookingId: booking.id,
            clientProfileId: booking.clientProfileId,
          },
          select: { id: true },
        });
        const sent = await deliverBookingEmail(
          log.id,
          buildClientInvitationEmail(invitation.email, invitation.firstName, invitation.url),
        );
        if (sent) await recordClientInvitationSent(null, invitation.invitationId, invitation.clientProfileId);
        else await revokeUndeliveredClientInvitation(null, invitation.invitationId, invitation.clientProfileId);
        delivered = sent && delivered;
      }
    } catch (error) {
      console.error("Guest client invitation failed", error instanceof Error ? error.name : "unknown error");
      delivered = false;
    }
  }

  if (clinicAlert) {
    delivered = (await deliverBookingEmail(
      clinicAlert.id,
      clinicNewBookingNotification(booking, settings, CONTACT_INBOX),
    )) && delivered;
  }

  if (staffAlert) {
    delivered = (await deliverBookingEmail(
      staffAlert.id,
      staffNewBookingNotification(booking, settings, staffAlert.recipientEmail),
    )) && delivered;
  }

  try {
    await processCalendarSyncForBooking(booking.id);
  } catch (error) {
    console.error("Calendar sync after booking failed", error instanceof Error ? error.name : "unknown error");
  }

  return delivered;
}

export async function createGuestBooking(input: BookingSlotRequest, contact: GuestContact) {
  const result = await createBookingRecord({ slotRequest: input, source: { kind: "guest", contact }, actorUserId: null });
  const emailsDelivered = await sendBookingCreationEmails(result);
  return {
    bookingNumber: result.booking.bookingNumber,
    emailsDelivered,
    manageUrl: result.rawManageToken ? manageUrl(result.rawManageToken) : null,
    confirmationToken: result.rawConfirmationToken,
  };
}

export async function createProfileBooking(input: BookingSlotRequest, clientProfileId: string, actorUserId: string) {
  const result = await createBookingRecord({ slotRequest: input, source: { kind: "profile", clientProfileId }, actorUserId });
  const emailsDelivered = await sendBookingCreationEmails(result);
  return {
    bookingNumber: result.booking.bookingNumber,
    emailsDelivered,
    confirmationToken: result.rawConfirmationToken,
  };
}

export async function createAdminBooking(
  input: Omit<BookingSlotRequest, "therapistSelection"> & { staffId: string },
  clientProfileId: string,
  actorUserId: string,
) {
  const result = await createBookingRecord({
    slotRequest: { ...input, therapistSelection: BookingTherapistSelection.SPECIFIC },
    source: { kind: "profile", clientProfileId },
    actorUserId,
  });
  const emailsDelivered = await sendBookingCreationEmails(result);
  return {
    bookingNumber: result.booking.bookingNumber,
    emailsDelivered,
    confirmationToken: result.rawConfirmationToken,
  };
}
