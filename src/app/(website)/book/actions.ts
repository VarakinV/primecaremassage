"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";

import { RoleName } from "@/generated/prisma/client";
import { getAuthContext } from "@/lib/modules/auth/guards";
import { assignRole, linkClientProfileAfterVerification } from "@/lib/modules/users/profiles";
import { prisma } from "@/lib/db/prisma";
import { BookingConflictError, BookingRuleError } from "@/lib/modules/booking/shared";
import { createGuestBooking, createProfileBooking } from "@/lib/modules/booking/booking-creation";
import { cancelGuestBooking } from "@/lib/modules/booking/bookings";
import { BookingInputError, getAvailableSlots } from "@/lib/modules/booking/availability";
import { checkGuestBookingRateLimit } from "@/lib/modules/booking/rate-limit";
import { availabilityQuerySchema, guestContactSchema, publicBookingSchema } from "@/lib/modules/booking/validation";
import { verifyRecaptchaToken } from "@/lib/modules/integrations/recaptcha/verify";
import { fieldErrorsFromZod } from "@/lib/validation/credentials";

export type BookingActionResult = {
  status: "idle" | "error" | "success";
  message?: string;
  fieldErrors?: Record<string, string>;
  slots?: Awaited<ReturnType<typeof getAvailableSlots>>;
  bookingNumber?: string;
  emailsDelivered?: boolean;
  manageUrl?: string;
  confirmationToken?: string;
};

function bookingRuleMessage(error: unknown) {
  if (error instanceof BookingConflictError) return error.message;
  if (error instanceof BookingRuleError || error instanceof BookingInputError) return error.message;
  return "We couldn't complete the booking. Please choose another time or contact the clinic.";
}

export async function getAvailableSlotsAction(input: unknown): Promise<BookingActionResult> {
  const parsed = availabilityQuerySchema.safeParse(input);
  if (!parsed.success) {
    return {
      status: "error",
      message: parsed.error.issues[0]?.message ?? "Choose a valid service, date, and therapist preference.",
      fieldErrors: fieldErrorsFromZod(parsed.error),
    };
  }

  try {
    const slots = await getAvailableSlots(parsed.data);
    return { status: "success", slots };
  } catch (error) {
    console.error("Availability lookup failed", error instanceof Error ? error.name : "unknown error");
    return { status: "error", message: "Availability is temporarily unavailable. Please try again." };
  }
}

export async function createPublicBookingAction(formData: FormData): Promise<BookingActionResult> {
  const parsed = publicBookingSchema.safeParse({
    serviceId: formData.get("serviceId"),
    durationId: formData.get("durationId"),
    startsAt: formData.get("startsAt"),
    therapistSelection: formData.get("therapistSelection"),
    staffId: formData.get("staffId") || null,
    genderPreference: formData.get("genderPreference"),
    firstName: formData.get("firstName") ?? undefined,
    lastName: formData.get("lastName") ?? undefined,
    email: formData.get("email") ?? undefined,
    phone: formData.get("phone") ?? undefined,
    recaptchaToken: formData.get("recaptchaToken") ?? undefined,
  });
  if (!parsed.success) {
    return {
      status: "error",
      message: "Check the booking details and try again.",
      fieldErrors: fieldErrorsFromZod(parsed.error),
    };
  }

  const input = {
    serviceId: parsed.data.serviceId,
    durationId: parsed.data.durationId,
    startsAt: parsed.data.startsAt,
    therapistSelection: parsed.data.therapistSelection,
    staffId: parsed.data.staffId,
    genderPreference: parsed.data.genderPreference,
  };

  try {
    const context = await getAuthContext();
    let result: { bookingNumber: string; emailsDelivered: boolean; manageUrl?: string | null; confirmationToken?: string };

    if (context) {
      const nameParts = context.user.name.trim().split(/\s+/);
      await linkClientProfileAfterVerification({
        userId: context.user.id,
        email: context.user.email,
        firstName: context.user.firstName ?? nameParts[0] ?? "",
        lastName: context.user.lastName ?? nameParts.slice(1).join(" "),
        phone: context.user.phone,
      });
      await assignRole(context.user.id, RoleName.CLIENT);
      const profile = await prisma.clientProfile.findUnique({
        where: { userId: context.user.id },
        select: { id: true },
      });
      if (!profile) throw new BookingRuleError("Your client profile could not be loaded.");
      result = await createProfileBooking(input, profile.id, context.user.id);
    } else {
      const contact = guestContactSchema.safeParse({
        firstName: parsed.data.firstName ?? "",
        lastName: parsed.data.lastName ?? "",
        email: parsed.data.email ?? "",
        phone: parsed.data.phone ?? "",
      });
      if (!contact.success) {
        return {
          status: "error",
          message: "Check your contact details.",
          fieldErrors: fieldErrorsFromZod(contact.error),
        };
      }

      const requestHeaders = await headers();
      const ip = requestHeaders.get("x-forwarded-for")?.split(",")[0]?.trim()
        ?? requestHeaders.get("x-real-ip")
        ?? "unknown";
      const allowed = await checkGuestBookingRateLimit(ip, contact.data.email);
      if (!allowed) {
        return { status: "error", message: "Too many booking attempts. Please wait 15 minutes and try again." };
      }

      const token = parsed.data.recaptchaToken ?? "";
      if (!(await verifyRecaptchaToken(token, "booking"))) {
        return { status: "error", message: "We couldn't verify the spam check. Refresh and try again." };
      }
      result = await createGuestBooking(input, contact.data);
    }

    return {
      status: "success",
      bookingNumber: result.bookingNumber,
      emailsDelivered: result.emailsDelivered,
      manageUrl: !result.emailsDelivered ? result.manageUrl ?? undefined : undefined,
      confirmationToken: result.confirmationToken,
      message: result.emailsDelivered
        ? `Your appointment is confirmed. Booking number: ${result.bookingNumber}.`
        : `Your appointment is confirmed as ${result.bookingNumber}, but an email could not be delivered. Please contact the clinic.`,
    };
  } catch (error) {
    if (error instanceof BookingConflictError || error instanceof BookingRuleError || error instanceof BookingInputError) {
      return { status: "error", message: bookingRuleMessage(error) };
    }
    console.error("Public booking failed", error instanceof Error ? error.name : "unknown error");
    return { status: "error", message: "We couldn't complete the booking. Please try again or contact the clinic." };
  }
}

export async function cancelGuestBookingAction(formData: FormData): Promise<BookingActionResult> {
  const token = formData.get("token");
  const reason = formData.get("reason");
  if (typeof token !== "string" || token.length === 0 || token.length > 256) {
    return { status: "error", message: "This manage link is invalid or has expired." };
  }

  try {
    const result = await cancelGuestBooking(token, typeof reason === "string" ? reason : undefined);
    revalidatePath("/admin/bookings");
    return {
      status: "success",
      bookingNumber: result.bookingNumber,
      emailsDelivered: result.emailsDelivered,
      message: result.emailsDelivered
        ? "Your booking was cancelled. Cancellation emails have been sent."
        : "Your booking was cancelled, but an email could not be delivered. Please contact the clinic.",
    };
  } catch (error) {
    if (error instanceof BookingConflictError || error instanceof BookingRuleError) {
      return { status: "error", message: error.message };
    }
    console.error("Guest cancellation failed", error instanceof Error ? error.name : "unknown error");
    return { status: "error", message: "We couldn't cancel the booking. Please contact the clinic." };
  }
}

