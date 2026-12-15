import { z } from "zod";

import { confirmPasswordSchema, nameField, passwordSchema, phoneSchema } from "./credentials";

export const profileInputSchema = z.object({
  firstName: nameField("First name"),
  lastName: nameField("Last name"),
  phone: phoneSchema,
});

export type ProfileInput = z.infer<typeof profileInputSchema>;

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Enter your current password"),
    newPassword: passwordSchema,
    confirm: confirmPasswordSchema,
  })
  .refine((data) => data.newPassword === data.confirm, {
    message: "The passwords do not match",
    path: ["confirm"],
  });
