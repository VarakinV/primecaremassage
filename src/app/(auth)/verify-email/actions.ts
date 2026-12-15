"use server";

import { auth } from "@/lib/auth/auth";
import { fieldErrorsFromZod, forgotPasswordSchema } from "@/lib/validation/credentials";

export type ResendVerificationState = {
  status: "idle" | "error" | "success";
  message?: string;
  fieldErrors?: Record<string, string>;
  email?: string;
};

export async function resendVerificationEmail(
  formData: FormData,
): Promise<ResendVerificationState> {
  const parsed = forgotPasswordSchema.safeParse({ email: formData.get("email") });

  if (!parsed.success) {
    return {
      status: "error",
      message: "Check the highlighted field.",
      fieldErrors: fieldErrorsFromZod(parsed.error),
    };
  }

  try {
    await auth.api.sendVerificationEmail({
      body: { email: parsed.data.email, callbackURL: "/verify-email" },
    });
  } catch (error) {
    console.error("Verification email request failed", error);
  }

  return { status: "success", email: parsed.data.email };
}
