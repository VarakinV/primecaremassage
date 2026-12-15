"use server";

import { auth } from "@/lib/auth/auth";
import { authErrorCode } from "@/lib/modules/auth/error-code";
import { fieldErrorsFromZod, resetPasswordSchema } from "@/lib/validation/credentials";

export type ResetPasswordState = {
  status: "idle" | "error" | "success";
  message?: string;
  fieldErrors?: Record<string, string>;
};

export async function resetPassword(formData: FormData): Promise<ResetPasswordState> {
  const parsed = resetPasswordSchema.safeParse({
    token: formData.get("token"),
    password: formData.get("password"),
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
    await auth.api.resetPassword({
      body: { newPassword: parsed.data.password, token: parsed.data.token },
    });
  } catch (error) {
    const code = authErrorCode(error);
    if (code === "INVALID_TOKEN" || code === "TOKEN_EXPIRED") {
      return {
        status: "error",
        message: "This reset link is invalid or has expired. Request a new one.",
      };
    }
    if (code === "PASSWORD_TOO_SHORT" || code === "PASSWORD_TOO_LONG" || code === "WEAK_PASSWORD") {
      return {
        status: "error",
        message: "Check the highlighted fields.",
        fieldErrors: { password: "Choose a password with at least 12 characters, a letter and a number." },
      };
    }
    console.error("Password reset failed", error);
    return { status: "error", message: "We couldn't reset your password. Please try again." };
  }

  return { status: "success" };
}
