"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { auth } from "@/lib/auth/auth";
import { requireAdminForAction, ForbiddenError, UnauthenticatedError } from "@/lib/modules/auth/action-guards";
import {
  categoryInputSchema,
  serviceInputSchema,
} from "@/lib/modules/catalog/catalog";
import {
  CatalogConflictError,
  createCategory,
  createService,
  deleteServiceIfUnused,
  reorderServices,
  setCategoryActive,
  setServiceActive,
  setStaffServices,
  updateCategory,
  updateService,
} from "@/lib/modules/catalog/catalog-actions";
import { fieldErrorsFromZod } from "@/lib/validation/credentials";
import {
  createSelfStaffProfile,
  createStaff,
  selfStaffProfileSchema,
  setStaffActive,
  staffInputSchema,
  updateStaff,
} from "@/lib/modules/staff/staff";

export type ActionResult = {
  status: "idle" | "error" | "success";
  message?: string;
  fieldErrors?: Record<string, string>;
};

function failure(error: unknown): ActionResult {
  if (error instanceof UnauthenticatedError) return { status: "error", message: error.message };
  if (error instanceof ForbiddenError) return { status: "error", message: error.message };
  if (error instanceof CatalogConflictError) return { status: "error", message: error.message };
  console.error("Admin action failed", error);
  return { status: "error", message: "Something went wrong. Please try again." };
}

function formValue(formData: FormData, key: string) {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

function checkboxValue(formData: FormData, key: string) {
  return formData.get(key) === "on" || formData.get(key) === "true";
}

const idSchema = z.uuid("Invalid record");

function refreshCatalog() {
  revalidatePath("/admin/services");
  revalidatePath("/admin/service-categories");
  revalidatePath("/admin/staff");
  revalidatePath("/admin/audit");
  revalidatePath("/admin/bookings");
  revalidatePath("/book");
}

export async function saveCategoryAction(formData: FormData): Promise<ActionResult> {
  try {
    const actor = await requireAdminForAction();
    const parsed = categoryInputSchema.safeParse({
      name: formValue(formData, "name"),
      slug: formValue(formData, "slug"),
      sortOrder: formValue(formData, "sortOrder") || "0",
      isActive: checkboxValue(formData, "isActive"),
    });
    if (!parsed.success) {
      return { status: "error", message: "Check the highlighted fields.", fieldErrors: fieldErrorsFromZod(parsed.error) };
    }

    const id = formValue(formData, "id");
    if (id) {
      const checked = idSchema.safeParse(id);
      if (!checked.success) return { status: "error", message: "Invalid record" };
      await updateCategory(actor.user.id, checked.data, parsed.data);
    } else {
      await createCategory(actor.user.id, parsed.data);
    }
    refreshCatalog();
    return { status: "success", message: "Category saved." };
  } catch (error) {
    return failure(error);
  }
}

export async function saveServiceAction(formData: FormData): Promise<ActionResult> {
  try {
    const actor = await requireAdminForAction();
    const categoryRaw = formValue(formData, "categoryId");
    const durationMinutes = formData.getAll("durationMinutes");
    const durationPrices = formData.getAll("priceCad");
    const durations = durationMinutes
      .map((value, index) => ({
        durationMinutes: typeof value === "string" ? value : "",
        priceCad: typeof durationPrices[index] === "string" ? (durationPrices[index] as string) : "",
        isActive: true,
      }))
      .filter((duration) => duration.durationMinutes.trim() !== "" || duration.priceCad.trim() !== "");
    const parsed = serviceInputSchema.safeParse({
      categoryId: categoryRaw === "" ? null : categoryRaw,
      name: formValue(formData, "name"),
      slug: formValue(formData, "slug"),
      description: formValue(formData, "description") || null,
      durations,
      bufferBeforeMinutes: formValue(formData, "bufferBeforeMinutes") || "0",
      bufferAfterMinutes: formValue(formData, "bufferAfterMinutes") || "0",
      isActive: checkboxValue(formData, "isActive"),
      staffIds: formData
        .getAll("staffIds")
        .filter((value): value is string => typeof value === "string" && value.length > 0),
    });
    if (!parsed.success) {
      return { status: "error", message: "Check the highlighted fields.", fieldErrors: fieldErrorsFromZod(parsed.error) };
    }

    const id = formValue(formData, "id");
    if (id) {
      const checked = idSchema.safeParse(id);
      if (!checked.success) return { status: "error", message: "Invalid record" };
      await updateService(actor.user.id, checked.data, parsed.data);
    } else {
      await createService(actor.user.id, parsed.data);
    }
    refreshCatalog();
    return { status: "success", message: "Service saved." };
  } catch (error) {
    return failure(error);
  }
}

export async function toggleCategoryActiveAction(formData: FormData): Promise<ActionResult> {
  try {
    const actor = await requireAdminForAction();
    const id = idSchema.safeParse(formValue(formData, "id"));
    if (!id.success) return { status: "error", message: "Invalid record" };
    const next = formValue(formData, "next") === "true";
    await setCategoryActive(actor.user.id, id.data, next);
    refreshCatalog();
    return { status: "success", message: next ? "Category activated." : "Category deactivated." };
  } catch (error) {
    return failure(error);
  }
}

export async function toggleServiceActiveAction(formData: FormData): Promise<ActionResult> {
  try {
    const actor = await requireAdminForAction();
    const id = idSchema.safeParse(formValue(formData, "id"));
    if (!id.success) return { status: "error", message: "Invalid record" };
    const next = formValue(formData, "next") === "true";
    await setServiceActive(actor.user.id, id.data, next);
    refreshCatalog();
    return { status: "success", message: next ? "Service activated." : "Service deactivated." };
  } catch (error) {
    return failure(error);
  }
}

export async function deleteServiceAction(formData: FormData): Promise<ActionResult> {
  try {
    const actor = await requireAdminForAction();
    const id = idSchema.safeParse(formValue(formData, "id"));
    if (!id.success) return { status: "error", message: "Invalid record" };
    await deleteServiceIfUnused(actor.user.id, id.data);
    refreshCatalog();
    return { status: "success", message: "Service deleted." };
  } catch (error) {
    return failure(error);
  }
}

export async function saveStaffServicesAction(formData: FormData): Promise<ActionResult> {
  try {
    const actor = await requireAdminForAction();
    const staffId = idSchema.safeParse(formValue(formData, "staffId"));
    if (!staffId.success) return { status: "error", message: "Invalid record" };
    const serviceIds = formData.getAll("serviceIds").map((value) => idSchema.safeParse(value));
    if (serviceIds.some((result) => !result.success)) return { status: "error", message: "Invalid service" };
    await setStaffServices(
      actor.user.id,
      staffId.data,
      serviceIds.map((result) => (result as { data: string }).data),
    );
    refreshCatalog();
    return { status: "success", message: "Service assignments saved." };
  } catch (error) {
    return failure(error);
  }
}

export async function createStaffAction(formData: FormData): Promise<ActionResult & { inviteSentTo?: string }> {
  try {
    const actor = await requireAdminForAction();
    const parsed = staffInputSchema.safeParse({
      displayName: formValue(formData, "displayName"),
      firstName: formValue(formData, "firstName"),
      lastName: formValue(formData, "lastName"),
      email: formValue(formData, "email"),
      gender: formValue(formData, "gender"),
    });
    if (!parsed.success) {
      return { status: "error", message: "Check the highlighted fields.", fieldErrors: fieldErrorsFromZod(parsed.error) };
    }

    const { email } = await createStaff(actor.user.id, parsed.data);
    try {
      await auth.api.requestPasswordReset({
        body: { email, redirectTo: "/reset-password" },
      });
    } catch (error) {
      console.error("Staff set-password email failed", error);
    }
    refreshCatalog();
    return {
      status: "success",
      message: "Staff profile created. A set-password email was sent to the staff member.",
      inviteSentTo: email,
    };
  } catch (error) {
    return failure(error);
  }
}

export async function updateStaffAction(formData: FormData): Promise<ActionResult> {
  try {
    const actor = await requireAdminForAction();
    const staffId = idSchema.safeParse(formValue(formData, "id"));
    if (!staffId.success) return { status: "error", message: "Invalid record" };
    const parsed = staffInputSchema
      .pick({ displayName: true, gender: true })
      .safeParse({ displayName: formValue(formData, "displayName"), gender: formValue(formData, "gender") });
    if (!parsed.success) {
      return { status: "error", message: "Check the highlighted fields.", fieldErrors: fieldErrorsFromZod(parsed.error) };
    }
    await updateStaff(actor.user.id, staffId.data, parsed.data);
    refreshCatalog();
    return { status: "success", message: "Staff profile saved." };
  } catch (error) {
    return failure(error);
  }
}

export async function addSelfTherapistAction(formData: FormData): Promise<ActionResult> {
  try {
    const actor = await requireAdminForAction();
    const parsed = selfStaffProfileSchema.safeParse({
      displayName: formValue(formData, "displayName"),
      gender: formValue(formData, "gender"),
    });
    if (!parsed.success) {
      return { status: "error", message: "Check the highlighted fields.", fieldErrors: fieldErrorsFromZod(parsed.error) };
    }

    await createSelfStaffProfile(actor.user.id, parsed.data);
    refreshCatalog();
    return { status: "success", message: "Your therapist profile has been created." };
  } catch (error) {
    return failure(error);
  }
}

export async function setStaffActiveAction(formData: FormData): Promise<ActionResult> {
  try {
    const actor = await requireAdminForAction();
    const staffId = idSchema.safeParse(formValue(formData, "id"));
    if (!staffId.success) return { status: "error", message: "Invalid record" };
    const next = formValue(formData, "next") === "true";
    await setStaffActive(actor.user.id, staffId.data, next);
    refreshCatalog();
    return { status: "success", message: next ? "Staff activated." : "Staff deactivated." };
  } catch (error) {
    return failure(error);
  }
}

export async function reorderServicesAction(formData: FormData): Promise<ActionResult> {
  try {
    const actor = await requireAdminForAction();
    const ids = formValue(formData, "order")
      .split(",")
      .map((value) => value.trim())
      .filter(Boolean);
    const parsed = z.array(z.uuid()).min(1, "No services to reorder").safeParse(ids);
    if (!parsed.success) return { status: "error", message: "Invalid reorder request." };
    if (new Set(parsed.data).size !== parsed.data.length) {
      return { status: "error", message: "Duplicate services in the order." };
    }
    await reorderServices(actor.user.id, parsed.data);
    refreshCatalog();
    return { status: "success", message: "Service order saved." };
  } catch (error) {
    return failure(error);
  }
}
