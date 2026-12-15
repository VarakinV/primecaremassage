import { BookingGenderPreference, BookingTherapistSelection } from "@/generated/prisma/client";
import { emailSchema, nameField, phoneSchema } from "@/lib/validation/credentials";
import { z } from "zod";

const validDateOnly = (value: string) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day)).toISOString().slice(0, 10) === value;
};

export const availabilityQuerySchema = z.object({
  serviceId: z.uuid("Choose a service"),
  durationId: z.uuid("Choose a service duration").nullable().optional(),
  date: z.string().refine(validDateOnly, "Choose a valid date"),
  genderPreference: z.enum(BookingGenderPreference),
  staffId: z.uuid().nullable().optional(),
});

export const publicBookingSchema = z
  .object({
    serviceId: z.uuid("Choose a service"),
    durationId: z.uuid("Choose a service duration"),
    startsAt: z.string().refine((value) => value.endsWith("Z") && Number.isFinite(Date.parse(value)), "Choose an available time"),
    therapistSelection: z.enum(BookingTherapistSelection),
    staffId: z.uuid().nullable().optional(),
    genderPreference: z.enum(BookingGenderPreference),
    firstName: z.string().optional(),
    lastName: z.string().optional(),
    email: z.string().optional(),
    phone: z.string().optional(),
    recaptchaToken: z.string().optional(),
  })
  .refine(
    (input) => input.therapistSelection === BookingTherapistSelection.ANY_AVAILABLE || Boolean(input.staffId),
    { message: "Choose a therapist", path: ["staffId"] },
  );

export const adminBookingSchema = z.object({
  clientProfileId: z.uuid("Choose a client"),
  serviceId: z.uuid("Choose a service"),
  durationId: z.uuid("Choose a service duration").nullable().optional(),
  startsAt: z.string().refine((value) => value.endsWith("Z") && Number.isFinite(Date.parse(value)), "Choose an available time"),
  staffId: z.uuid("Choose a therapist"),
  genderPreference: z.enum(BookingGenderPreference),
});

export const guestContactSchema = z.object({
  firstName: nameField("First name"),
  lastName: nameField("Last name"),
  email: emailSchema,
  phone: phoneSchema.refine((value) => value.length > 0, "Phone is required for clinic contact"),
});

export type GuestContact = z.infer<typeof guestContactSchema>;

export const cancellationSchema = z.object({
  bookingId: z.uuid().optional(),
  manageToken: z.string().min(1).max(256).optional(),
  reason: z.string().trim().max(500).optional(),
}).refine((input) => Boolean(input.bookingId) !== Boolean(input.manageToken), {
  message: "Provide either a booking ID or a manage link token",
});
