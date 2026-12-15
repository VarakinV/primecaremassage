"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";

import { auth } from "@/lib/auth/auth";
import { UnauthenticatedError, requireUserForAction } from "@/lib/modules/auth/action-guards";
import { authErrorCode } from "@/lib/modules/auth/error-code";
import { AVATAR_MAX_BYTES, AVATAR_TYPES, removeAvatar, saveAvatar } from "@/lib/modules/users/avatar";
import { updateOwnProfile } from "@/lib/modules/users/profile";
import { fieldErrorsFromZod } from "@/lib/validation/credentials";
import { changePasswordSchema, profileInputSchema } from "@/lib/validation/profile";

export type ProfileActionResult = {
  status: "idle" | "error" | "success";
  message?: string;
  fieldErrors?: Record<string, string>;
};

export async function updateProfileAction(formData: FormData): Promise<ProfileActionResult> {
  try {
    const context = await requireUserForAction();
    const parsed = profileInputSchema.safeParse({
      firstName: formData.get("firstName"),
      lastName: formData.get("lastName"),
      phone: formData.get("phone") ?? "",
    });
    if (!parsed.success) {
      return {
        status: "error",
        message: "Check the highlighted fields.",
        fieldErrors: fieldErrorsFromZod(parsed.error),
      };
    }

    await updateOwnProfile(context.user.id, parsed.data);
    revalidatePath("/my-profile");
    revalidatePath("/portal");
    revalidatePath("/account");
    revalidatePath("/staff");
    revalidatePath("/admin");
    return { status: "success", message: "Your profile has been updated." };
  } catch (error) {
    if (error instanceof UnauthenticatedError) return { status: "error", message: error.message };
    console.error("Profile update failed", error);
    return { status: "error", message: "We couldn't save your profile. Please try again." };
  }
}

export async function changePasswordAction(formData: FormData): Promise<ProfileActionResult> {
  try {
    await requireUserForAction();
    const parsed = changePasswordSchema.safeParse({
      currentPassword: formData.get("currentPassword"),
      newPassword: formData.get("newPassword"),
      confirm: formData.get("confirm"),
    });
    if (!parsed.success) {
      return {
        status: "error",
        message: "Check the highlighted fields.",
        fieldErrors: fieldErrorsFromZod(parsed.error),
      };
    }

    try {
      await auth.api.changePassword({
        headers: await headers(),
        body: {
          currentPassword: parsed.data.currentPassword,
          newPassword: parsed.data.newPassword,
          revokeOtherSessions: false,
        },
      });
    } catch (error) {
      const code = authErrorCode(error);
      if (code === "INVALID_PASSWORD") {
        return {
          status: "error",
          message: "Check the highlighted fields.",
          fieldErrors: { currentPassword: "That is not your current password." },
        };
      }
      if (code === "PASSWORD_TOO_SHORT" || code === "PASSWORD_TOO_LONG" || code === "WEAK_PASSWORD") {
        return {
          status: "error",
          message: "Check the highlighted fields.",
          fieldErrors: { newPassword: "Choose a password with at least 12 characters, a letter and a number." },
        };
      }
      throw error;
    }

    try {
      await auth.api.revokeOtherSessions({ headers: await headers() });
    } catch (error) {
      console.error("Revoking other sessions after password change failed", error);
    }

    return { status: "success", message: "Your password has been updated. Other devices have been signed out." };
  } catch (error) {
    if (error instanceof UnauthenticatedError) return { status: "error", message: error.message };
    console.error("Password change failed", error);
    return { status: "error", message: "We couldn't change your password. Please try again." };
  }
}

function refreshAvatarSurfaces() {
  revalidatePath("/my-profile");
  revalidatePath("/portal");
  revalidatePath("/account");
  revalidatePath("/staff");
  revalidatePath("/admin");
  revalidatePath("/book");
}

export async function updateAvatarAction(formData: FormData): Promise<ProfileActionResult> {
  try {
    const context = await requireUserForAction();
    const file = formData.get("avatar");
    if (!(file instanceof File)) return { status: "error", message: "Choose an image to upload." };
    if (!AVATAR_TYPES.has(file.type)) return { status: "error", message: "Use a JPG, PNG, or WebP image." };
    if (file.size === 0) return { status: "error", message: "The image is empty." };
    if (file.size > AVATAR_MAX_BYTES) return { status: "error", message: "Image is too large. Use one under 1 MB." };

    const bytes = new Uint8Array(await file.arrayBuffer());
    await saveAvatar(context.user.id, bytes, file.type);
    refreshAvatarSurfaces();
    return { status: "success", message: "Your photo has been updated." };
  } catch (error) {
    if (error instanceof UnauthenticatedError) return { status: "error", message: error.message };
    console.error("Avatar update failed", error instanceof Error ? error.name : "unknown error");
    return { status: "error", message: "We couldn't save your photo. Please try again." };
  }
}

export async function removeAvatarAction(): Promise<ProfileActionResult> {
  try {
    const context = await requireUserForAction();
    await removeAvatar(context.user.id);
    refreshAvatarSurfaces();
    return { status: "success", message: "Your photo has been removed." };
  } catch (error) {
    if (error instanceof UnauthenticatedError) return { status: "error", message: error.message };
    console.error("Avatar removal failed", error instanceof Error ? error.name : "unknown error");
    return { status: "error", message: "We couldn't remove your photo. Please try again." };
  }
}
