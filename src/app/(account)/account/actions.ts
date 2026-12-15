"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { requireUserForAction, UnauthenticatedError } from "@/lib/modules/auth/action-guards";
import { BookingConflictError, BookingRuleError } from "@/lib/modules/booking/shared";
import { cancelClientBooking } from "@/lib/modules/booking/bookings";
import { prisma } from "@/lib/db/prisma";

export type AccountBookingActionResult = {
  status: "idle" | "error" | "success";
  message?: string;
};

export async function cancelOwnBookingAction(formData: FormData): Promise<AccountBookingActionResult> {
  try {
    const context = await requireUserForAction();
    const parsedId = z.uuid().safeParse(formData.get("bookingId"));
    if (!parsedId.success) return { status: "error", message: "Invalid booking." };

    const profile = await prisma.clientProfile.findUnique({
      where: { userId: context.user.id },
      select: { id: true },
    });
    if (!profile) return { status: "error", message: "No client profile is linked to your account." };

    const result = await cancelClientBooking(profile.id, parsedId.data, context.user.id);
    revalidatePath("/account");
    revalidatePath("/admin/bookings");
    return {
      status: "success",
      message: result.emailsDelivered
        ? `Booking ${result.bookingNumber} cancelled. A confirmation email was sent.`
        : `Booking ${result.bookingNumber} cancelled, but an email could not be delivered. Contact the clinic if needed.`,
    };
  } catch (error) {
    if (error instanceof UnauthenticatedError || error instanceof BookingConflictError || error instanceof BookingRuleError) {
      return { status: "error", message: error.message };
    }
    console.error("Client booking cancellation failed", error instanceof Error ? error.name : "unknown error");
    return { status: "error", message: "We couldn't cancel the booking. Please contact the clinic." };
  }
}
