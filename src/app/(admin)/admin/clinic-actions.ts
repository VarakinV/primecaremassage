"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { ForbiddenError, requireAdminForAction, UnauthenticatedError } from "@/lib/modules/auth/action-guards";
import {
  bookingPolicySchema,
  ClinicConfigConflictError,
  closureInputSchema,
  createClosure,
  createTax,
  operatingHoursSchema,
  replaceOperatingHours,
  saveBookingPolicy,
  setClosureActive,
  setTaxActive,
  taxInputSchema,
  updateClosure,
  updateTax,
} from "@/lib/modules/clinic/clinic-config";
import { fieldErrorsFromZod } from "@/lib/validation/credentials";

export type ClinicActionResult = {
  status: "idle" | "error" | "success";
  message?: string;
  fieldErrors?: Record<string, string>;
};

const idSchema = z.uuid("Invalid record");

function value(formData: FormData, key: string) {
  const item = formData.get(key);
  return typeof item === "string" ? item : "";
}

function checked(formData: FormData, key: string) {
  return formData.get(key) === "on" || formData.get(key) === "true";
}

function failure(error: unknown): ClinicActionResult {
  if (error instanceof UnauthenticatedError || error instanceof ForbiddenError || error instanceof ClinicConfigConflictError) {
    return { status: "error", message: error.message };
  }
  console.error("Clinic settings action failed", error instanceof Error ? error.name : "unknown error");
  return { status: "error", message: "Something went wrong. Please try again." };
}

function refreshClinicSettings() {
  revalidatePath("/admin/availability");
  revalidatePath("/admin/blackouts");
  revalidatePath("/admin/taxes");
  revalidatePath("/admin/audit");
}

export async function saveOperatingHoursAction(formData: FormData): Promise<ClinicActionResult> {
  try {
    const actor = await requireAdminForAction();
    let raw: unknown;
    try {
      raw = JSON.parse(value(formData, "windows"));
    } catch {
      return { status: "error", message: "Clinic hours could not be read. Refresh and try again." };
    }

    const parsed = operatingHoursSchema.safeParse(raw);
    if (!parsed.success) {
      return { status: "error", message: parsed.error.issues[0]?.message ?? "Check the clinic hours." };
    }

    await replaceOperatingHours(actor.user.id, parsed.data);
    refreshClinicSettings();
    return { status: "success", message: "Clinic hours saved." };
  } catch (error) {
    return failure(error);
  }
}

export async function saveBookingPolicyAction(formData: FormData): Promise<ClinicActionResult> {
  try {
    const actor = await requireAdminForAction();
    const rawDays = value(formData, "manageLinkExpiryDays");
    const parsed = bookingPolicySchema.safeParse({
      leadTimeHours: value(formData, "leadTimeHours"),
      advanceWindowDays: value(formData, "advanceWindowDays"),
      slotIntervalMinutes: value(formData, "slotIntervalMinutes"),
      cancellationCutoffHours: value(formData, "cancellationCutoffHours"),
      manageLinkExpiryMode: value(formData, "manageLinkExpiryMode"),
      manageLinkExpiryDays: rawDays === "" ? null : rawDays,
      onlineBookingEnabled: checked(formData, "onlineBookingEnabled"),
      enableServiceFirst: checked(formData, "enableServiceFirst"),
      enablePractitionerFirst: checked(formData, "enablePractitionerFirst"),
      defaultBookingJourney: value(formData, "defaultBookingJourney"),
    });
    if (!parsed.success) {
      return {
        status: "error",
        message: "Check the booking rules.",
        fieldErrors: fieldErrorsFromZod(parsed.error),
      };
    }

    await saveBookingPolicy(actor.user.id, parsed.data);
    refreshClinicSettings();
    return { status: "success", message: "Booking rules saved." };
  } catch (error) {
    return failure(error);
  }
}

export async function saveClosureAction(formData: FormData): Promise<ClinicActionResult> {
  try {
    const actor = await requireAdminForAction();
    const parsed = closureInputSchema.safeParse({
      name: value(formData, "name"),
      startDate: value(formData, "startDate"),
      startTime: value(formData, "startTime"),
      endDate: value(formData, "endDate"),
      endTime: value(formData, "endTime"),
      endAtMidnight: checked(formData, "endAtMidnight"),
      allDay: checked(formData, "allDay"),
    });
    if (!parsed.success) {
      return {
        status: "error",
        message: "Check the blackout dates and times.",
        fieldErrors: fieldErrorsFromZod(parsed.error),
      };
    }

    const idValue = value(formData, "id");
    if (idValue) {
      const id = idSchema.safeParse(idValue);
      if (!id.success) return { status: "error", message: "Invalid blackout." };
      await updateClosure(actor.user.id, id.data, parsed.data);
    } else {
      await createClosure(actor.user.id, parsed.data);
    }
    refreshClinicSettings();
    return { status: "success", message: "Blackout saved." };
  } catch (error) {
    return failure(error);
  }
}

export async function toggleClosureAction(formData: FormData): Promise<ClinicActionResult> {
  try {
    const actor = await requireAdminForAction();
    const id = idSchema.safeParse(value(formData, "id"));
    if (!id.success) return { status: "error", message: "Invalid blackout." };
    const isActive = value(formData, "next") === "true";
    await setClosureActive(actor.user.id, id.data, isActive);
    refreshClinicSettings();
    return { status: "success", message: isActive ? "Blackout activated." : "Blackout deactivated." };
  } catch (error) {
    return failure(error);
  }
}

export async function saveTaxAction(formData: FormData): Promise<ClinicActionResult> {
  try {
    const actor = await requireAdminForAction();
    const parsed = taxInputSchema.safeParse({
      name: value(formData, "name"),
      ratePercent: value(formData, "ratePercent"),
      sortOrder: value(formData, "sortOrder") || "0",
    });
    if (!parsed.success) {
      return {
        status: "error",
        message: "Check the tax details.",
        fieldErrors: fieldErrorsFromZod(parsed.error),
      };
    }

    const idValue = value(formData, "id");
    if (idValue) {
      const id = idSchema.safeParse(idValue);
      if (!id.success) return { status: "error", message: "Invalid tax." };
      await updateTax(actor.user.id, id.data, parsed.data);
    } else {
      await createTax(actor.user.id, parsed.data);
    }
    refreshClinicSettings();
    return { status: "success", message: "Tax saved." };
  } catch (error) {
    return failure(error);
  }
}

export async function toggleTaxAction(formData: FormData): Promise<ClinicActionResult> {
  try {
    const actor = await requireAdminForAction();
    const id = idSchema.safeParse(value(formData, "id"));
    if (!id.success) return { status: "error", message: "Invalid tax." };
    const isActive = value(formData, "next") === "true";
    await setTaxActive(actor.user.id, id.data, isActive);
    refreshClinicSettings();
    return { status: "success", message: isActive ? "Tax activated." : "Tax deactivated." };
  } catch (error) {
    return failure(error);
  }
}
