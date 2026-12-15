"use server";

import { revalidatePath } from "next/cache";

import { prisma } from "@/lib/db/prisma";
import { requireRole } from "@/lib/modules/auth/guards";
import { disconnectStaffCalendar } from "@/lib/modules/integrations/google/google-calendar";
import {
  availabilityInputSchema,
  blackoutInputSchema,
  createStaffBlackout,
  deleteStaffBlackout,
  replaceStaffAvailability,
  setStaffBlackoutActive,
  StaffPortalError,
} from "@/lib/modules/staff/staff-portal";
import { fieldErrorsFromZod } from "@/lib/validation/credentials";

export type StaffActionResult = {
  status: "idle" | "error" | "success";
  message?: string;
  fieldErrors?: Record<string, string>;
};

function str(formData: FormData, key: string) {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

async function currentStaffId() {
  const context = await requireRole(["STAFF", "ADMIN"], "/staff");
  const staff = await prisma.staffProfile.findUnique({ where: { userId: context.user.id }, select: { id: true } });
  if (!staff) throw new StaffPortalError("Your therapist profile is not set up. Ask an administrator.");
  return staff.id;
}

function failure(error: unknown): StaffActionResult {
  if (error instanceof StaffPortalError) return { status: "error", message: error.message };
  console.error("Staff action failed", error instanceof Error ? error.name : "unknown error");
  return { status: "error", message: "Something went wrong. Please try again." };
}

export async function saveStaffAvailabilityAction(formData: FormData): Promise<StaffActionResult> {
  try {
    const staffId = await currentStaffId();
    const days = formData.getAll("dayOfWeek");
    const starts = formData.getAll("start");
    const ends = formData.getAll("end");
    const windows = days
      .map((day, index) => ({
        dayOfWeek: typeof day === "string" ? day : "",
        start: typeof starts[index] === "string" ? (starts[index] as string) : "",
        end: typeof ends[index] === "string" ? (ends[index] as string) : "",
      }))
      .filter((window) => window.start !== "" || window.end !== "");

    const parsed = availabilityInputSchema.safeParse(windows);
    if (!parsed.success) {
      return { status: "error", message: "Check your availability windows.", fieldErrors: fieldErrorsFromZod(parsed.error) };
    }

    await replaceStaffAvailability(staffId, parsed.data);
    revalidatePath("/staff/availability");
    return { status: "success", message: "Availability saved." };
  } catch (error) {
    return failure(error);
  }
}

export async function createStaffBlackoutAction(formData: FormData): Promise<StaffActionResult> {
  try {
    const staffId = await currentStaffId();
    const parsed = blackoutInputSchema.safeParse({
      name: str(formData, "name") || undefined,
      startDate: str(formData, "startDate"),
      start: str(formData, "start"),
      endDate: str(formData, "endDate"),
      end: str(formData, "end"),
    });
    if (!parsed.success) {
      return { status: "error", message: "Check the time off details.", fieldErrors: fieldErrorsFromZod(parsed.error) };
    }
    await createStaffBlackout(staffId, parsed.data);
    revalidatePath("/staff/availability");
    return { status: "success", message: "Time off added." };
  } catch (error) {
    return failure(error);
  }
}

export async function toggleStaffBlackoutAction(formData: FormData): Promise<StaffActionResult> {
  try {
    const staffId = await currentStaffId();
    const id = str(formData, "id");
    if (!id) return { status: "error", message: "Missing time off entry." };
    await setStaffBlackoutActive(staffId, id, str(formData, "next") === "true");
    revalidatePath("/staff/availability");
    return { status: "success", message: "Time off updated." };
  } catch (error) {
    return failure(error);
  }
}

export async function deleteStaffBlackoutAction(formData: FormData): Promise<StaffActionResult> {
  try {
    const staffId = await currentStaffId();
    const id = str(formData, "id");
    if (!id) return { status: "error", message: "Missing time off entry." };
    await deleteStaffBlackout(staffId, id);
    revalidatePath("/staff/availability");
    return { status: "success", message: "Time off removed." };
  } catch (error) {
    return failure(error);
  }
}

export async function disconnectCalendarAction(): Promise<StaffActionResult> {
  try {
    const staffId = await currentStaffId();
    await disconnectStaffCalendar(staffId);
    revalidatePath("/staff/calendar");
    return { status: "success", message: "Google Calendar disconnected." };
  } catch (error) {
    return failure(error);
  }
}
