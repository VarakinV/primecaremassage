"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { requireAdminForAction, ForbiddenError, UnauthenticatedError } from "@/lib/modules/auth/action-guards";
import { BookingConflictError, BookingRuleError } from "@/lib/modules/booking/shared";
import { createAdminBooking } from "@/lib/modules/booking/booking-creation";
import { cancelAdminBooking, reassignBookingStaff, updateBookingStatus } from "@/lib/modules/booking/bookings";
import { fieldErrorsFromZod } from "@/lib/validation/credentials";

export type AdminBookingActionResult = {
  status: "idle" | "error" | "success";
  message?: string;
  fieldErrors?: Record<string, string>;
  bookingNumber?: string;
};

const createAdminBookingSchema = z.object({
  clientProfileId: z.uuid("Choose a client"),
  serviceId: z.uuid("Choose a service"),
  durationId: z.uuid("Choose a service duration").nullable().optional(),
  staffId: z.uuid("Choose a therapist"),
  startsAt: z.string().refine((value) => value.endsWith("Z") && Number.isFinite(Date.parse(value)), "Choose an available time"),
  genderPreference: z.enum(["ANY", "FEMALE", "MALE"]),
});
const idSchema = z.uuid("Invalid booking or therapist");
const statusSchema = z.enum(["CONFIRMED", "COMPLETED", "NO_SHOW"]);

function value(formData: FormData, key: string) {
  const item = formData.get(key);
  return typeof item === "string" ? item : "";
}

function failure(error: unknown): AdminBookingActionResult {
  if (
    error instanceof UnauthenticatedError ||
    error instanceof ForbiddenError ||
    error instanceof BookingConflictError ||
    error instanceof BookingRuleError
  ) {
    return { status: "error", message: error.message };
  }
  console.error("Admin booking action failed", error instanceof Error ? error.name : "unknown error");
  return { status: "error", message: "Something went wrong. Please try again." };
}

function refreshBookings() {
  revalidatePath("/admin");
  revalidatePath("/admin/bookings");
  revalidatePath("/admin/audit");
  revalidatePath("/staff");
  revalidatePath("/staff/bookings");
  revalidatePath("/account");
}

export async function createAdminBookingAction(formData: FormData): Promise<AdminBookingActionResult> {
  try {
    const actor = await requireAdminForAction();
    const parsed = createAdminBookingSchema.safeParse({
      clientProfileId: value(formData, "clientProfileId"),
      serviceId: value(formData, "serviceId"),
      durationId: value(formData, "durationId") || null,
      staffId: value(formData, "staffId"),
      startsAt: value(formData, "startsAt"),
      genderPreference: value(formData, "genderPreference") || "ANY",
    });
    if (!parsed.success) {
      return {
        status: "error",
        message: "Check the booking details.",
        fieldErrors: fieldErrorsFromZod(parsed.error),
      };
    }

    const result = await createAdminBooking(
      {
        serviceId: parsed.data.serviceId,
        durationId: parsed.data.durationId,
        staffId: parsed.data.staffId,
        startsAt: parsed.data.startsAt,
        genderPreference: parsed.data.genderPreference,
      },
      parsed.data.clientProfileId,
      actor.user.id,
    );
    refreshBookings();
    return {
      status: "success",
      bookingNumber: result.bookingNumber,
      message: result.emailsDelivered
        ? `Booking ${result.bookingNumber} created and confirmation sent.`
        : `Booking ${result.bookingNumber} created, but one or more emails could not be delivered.`,
    };
  } catch (error) {
    return failure(error);
  }
}

export async function cancelAdminBookingAction(formData: FormData): Promise<AdminBookingActionResult> {
  try {
    const actor = await requireAdminForAction();
    const id = idSchema.safeParse(value(formData, "id"));
    if (!id.success) return { status: "error", message: "Invalid booking." };
    const result = await cancelAdminBooking(id.data, actor.user.id, value(formData, "reason"));
    refreshBookings();
    return {
      status: "success",
      message: result.emailsDelivered
        ? `Booking ${result.bookingNumber} cancelled and emails sent.`
        : `Booking ${result.bookingNumber} cancelled, but one or more emails could not be delivered.`,
    };
  } catch (error) {
    return failure(error);
  }
}

export async function updateBookingStatusAction(formData: FormData): Promise<AdminBookingActionResult> {
  try {
    const actor = await requireAdminForAction();
    const bookingId = idSchema.safeParse(value(formData, "id"));
    const status = statusSchema.safeParse(value(formData, "status"));
    if (!bookingId.success || !status.success) {
      return { status: "error", message: "Choose a valid status." };
    }
    const result = await updateBookingStatus(actor.user.id, bookingId.data, status.data);
    refreshBookings();
    return {
      status: "success",
      message: result.unchanged
        ? "This booking already has that status."
        : `Status updated to ${status.data.toLowerCase().replaceAll("_", " ")}.`,
    };
  } catch (error) {
    return failure(error);
  }
}

export async function reassignBookingStaffAction(formData: FormData): Promise<AdminBookingActionResult> {
  try {
    const actor = await requireAdminForAction();
    const bookingId = idSchema.safeParse(value(formData, "bookingId"));
    const staffId = idSchema.safeParse(value(formData, "staffId"));
    if (!bookingId.success || !staffId.success) return { status: "error", message: "Invalid booking or therapist." };
    const result = await reassignBookingStaff(actor.user.id, bookingId.data, staffId.data);
    refreshBookings();
    return {
      status: "success",
      message: result.unchanged
        ? "This therapist is already assigned."
        : result.emailsDelivered
          ? "Therapist reassigned. A booking update email was sent to the client."
          : "Therapist reassigned, but the update email could not be delivered.",
    };
  } catch (error) {
    return failure(error);
  }
}
