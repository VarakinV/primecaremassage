"use server";

import { auth } from "@/lib/auth/auth";
import { fieldErrorsFromZod, forgotPasswordSchema } from "@/lib/validation/credentials";

export type ForgotPasswordState = {
  status: "idle" | "error" | "success";
  message?: string;
  fieldErrors?: Record<string, string>;
  email?: string;
};

export async function requestPasswordReset(formData: FormData): Promise<ForgotPasswordState> {
  const parsed = forgotPasswordSchema.safeParse({ email: formData.get("email") });

  if (!parsed.success) {
    return {
      status: "error",
      message: "Check the highlighted field.",
      fieldErrors: fieldErrorsFromZod(parsed.error),
    };
  }

  try {
    await auth.api.requestPasswordReset({
      body: { email: parsed.data.email, redirectTo: "/reset-password" },
    });
  } catch (error) {
    console.error("Password reset request failed", error);
  }

  return { status: "success", email: parsed.data.email };
}
