import { z } from "zod";

export const emailSchema = z
  .string()
  .trim()
  .min(1, "Email is required")
  .max(254, "Email is too long")
  .pipe(z.email("Enter a valid email address"));

export const nameField = (label: string) =>
  z
    .string()
    .trim()
    .min(1, `${label} is required`)
    .max(60, `${label} is too long`)
    .regex(/^[\p{L}][\p{L}\p{N}\s'’.-]*$/u, `${label} can use letters, numbers, spaces, hyphens and apostrophes`);

export const passwordSchema = z
  .string()
  .min(12, "Use at least 12 characters")
  .max(128, "Use at most 128 characters")
  .regex(/[A-Za-z]/, "Include at least one letter")
  .regex(/[0-9]/, "Include at least one number");

export const phoneSchema = z
  .string()
  .trim()
  .max(20, "That phone number is too long")
  .refine((value) => /^[+()\-.\s\d]*$/.test(value), "Use digits, spaces and + ( ) - . only")
  .refine((value) => {
    const digits = value.match(/\d/g);
    return digits === null || digits.length >= 7;
  }, "Enter at least 7 digits");

export const confirmPasswordSchema = z.string().min(1, "Confirm your password");

const registrationBase = {
  firstName: nameField("First name"),
  lastName: nameField("Last name"),
  email: emailSchema,
  phone: phoneSchema,
  password: passwordSchema,
};

export const registrationSchema = z
  .object({
    ...registrationBase,
    confirm: confirmPasswordSchema,
  })
  .refine((data) => data.password === data.confirm, {
    message: "The passwords do not match",
    path: ["confirm"],
  });

export const passwordConfirmationSchema = z
  .object({
    password: passwordSchema,
    confirm: confirmPasswordSchema,
  })
  .refine((data) => data.password === data.confirm, {
    message: "The passwords do not match",
    path: ["confirm"],
  });

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Password is required"),
});

export const forgotPasswordSchema = z.object({
  email: emailSchema,
});

export const resetPasswordSchema = z
  .object({
    token: z.string().min(1, "This reset link is invalid or has expired"),
    password: passwordSchema,
    confirm: confirmPasswordSchema,
  })
  .refine((data) => data.password === data.confirm, {
    message: "The passwords do not match",
    path: ["confirm"],
  });

export type FieldErrors = Partial<Record<string, string>>;

export function fieldErrorsFromZod(error: z.ZodError): Record<string, string> {
  const fieldErrors: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = typeof issue.path[0] === "string" ? issue.path[0] : "form";
    if (!fieldErrors[key]) {
      fieldErrors[key] = issue.message;
    }
  }
  return fieldErrors;
}

export function fieldErrors(schema: z.ZodTypeAny, values: unknown): FieldErrors {
  const result = schema.safeParse(values);
  return result.success ? {} : fieldErrorsFromZod(result.error);
}
