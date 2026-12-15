"use server";

import { auth } from "@/lib/auth/auth";
import { authErrorCode } from "@/lib/modules/auth/error-code";
import { fieldErrorsFromZod, loginSchema } from "@/lib/validation/credentials";

export type LoginState = {
  status: "idle" | "error" | "success";
  message?: string;
  fieldErrors?: Record<string, string>;
  next?: string;
};

function safeNextPath(value: FormDataEntryValue | null): string {
  const candidate = typeof value === "string" ? value : "";
  if (candidate.startsWith("/") && !candidate.startsWith("//")) {
    return candidate;
  }
  return "/portal";
}

export async function signInWithPassword(formData: FormData): Promise<LoginState> {
  const parsed = loginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });

  if (!parsed.success) {
    return {
      status: "error",
      message: "Check the highlighted fields.",
      fieldErrors: fieldErrorsFromZod(parsed.error),
    };
  }

  const next = safeNextPath(formData.get("next"));

  try {
    await auth.api.signInEmail({
      body: { email: parsed.data.email, password: parsed.data.password },
    });
  } catch (error) {
    const code = authErrorCode(error);
    if (code === "EMAIL_NOT_VERIFIED") {
      return {
        status: "error",
        message:
          "Verify your email before signing in. We sent you a fresh verification link when you tried.",
      };
    }
    if (
      code === "INVALID_EMAIL_OR_PASSWORD" ||
      code === "INVALID_EMAIL" ||
      code === "INVALID_PASSWORD"
    ) {
      return { status: "error", message: "That email or password doesn't match our records." };
    }
    console.error("Sign-in failed", error);
    return { status: "error", message: "We couldn't sign you in. Please try again." };
  }

  return { status: "success", next };
}
