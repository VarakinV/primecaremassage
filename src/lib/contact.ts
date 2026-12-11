import { z } from "zod";

export const CONTACT_INBOX = "primecare_massage@outlook.com";
export const RECAPTCHA_ACTION = "contact";
export const RECAPTCHA_MIN_SCORE = 0.5;

const phoneRegex = /^\+?[0-9\s().-]{7,20}$/;

export const contactSchema = z.object({
  firstName: z.string().trim().min(1, "First name is required").max(60, "First name is too long"),
  lastName: z.string().trim().min(1, "Last name is required").max(60, "Last name is too long"),
  email: z.email("Enter a valid email address").max(254, "Email is too long"),
  phone: z
    .string()
    .trim()
    .regex(phoneRegex, "Enter a valid phone number")
    .refine((value) => {
      const digits = value.replace(/\D/g, "");
      return digits.length >= 10 && digits.length <= 15;
    }, "Enter a valid phone number (10–15 digits)"),
  message: z
    .string()
    .trim()
    .min(10, "Please tell us a little more (at least 10 characters)")
    .max(2000, "Message is too long (max 2000 characters)"),
  company: z.string().optional(),
  recaptchaToken: z.string().min(1, "reCAPTCHA token missing. Please try again."),
});

export type ContactFormInput = z.input<typeof contactSchema>;

export type ContactFormState = {
  status: "idle" | "success" | "error";
  message?: string;
  fieldErrors?: Partial<Record<"firstName" | "lastName" | "email" | "phone" | "message", string[]>>;
};

export const initialContactFormState: ContactFormState = { status: "idle" };
