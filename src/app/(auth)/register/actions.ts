"use server";

import { auth } from "@/lib/auth/auth";
import { authErrorCode, authErrorMessage } from "@/lib/modules/auth/error-code";
import { fieldErrorsFromZod, registrationSchema } from "@/lib/validation/credentials";

export type RegisterState = {
  status: "idle" | "error" | "success";
  message?: string;
  fieldErrors?: Record<string, string>;
  email?: string;
};

export async function registerAccount(formData: FormData): Promise<RegisterState> {
  const parsed = registrationSchema.safeParse({
    firstName: formData.get("firstName"),
    lastName: formData.get("lastName"),
    email: formData.get("email"),
    phone: formData.get("phone") ?? "",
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

  const { firstName, lastName, email, phone, password } = parsed.data;

  try {
    await auth.api.signUpEmail({
      body: {
        email,
        password,
        name: `${firstName} ${lastName}`,
        firstName,
        lastName,
        phone: phone === "" ? undefined : phone,
        callbackURL: "/verify-email",
      },
    });
  } catch (error) {
    const code = authErrorCode(error);
    if (code === "USER_ALREADY_EXISTS" || code === "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL") {
      return {
        status: "error",
        message: "Check the highlighted fields.",
        fieldErrors: { email: "An account with that email already exists. Try signing in instead." },
      };
    }
    if (
      code === "PASSWORD_TOO_SHORT" ||
      code === "PASSWORD_TOO_LONG" ||
      code === "VALIDATION_ERROR" ||
      code === "WEAK_PASSWORD"
    ) {
      return {
        status: "error",
        message: "Check the highlighted fields.",
        fieldErrors: { password: authErrorMessage(error) ?? "Choose a stronger password." },
      };
    }
    if (code === "INVALID_EMAIL") {
      return {
        status: "error",
        message: "Check the highlighted fields.",
        fieldErrors: { email: "Enter a valid email address." },
      };
    }
    console.error("Registration failed", error);
    return { status: "error", message: "We couldn't create your account. Please try again." };
  }

  return { status: "success", email };
}
