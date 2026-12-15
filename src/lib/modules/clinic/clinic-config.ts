import { BookingJourney, ManageLinkExpiryMode, Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/db/prisma";
import { recordAuditEvent } from "@/lib/modules/audit/audit-log";
import { z } from "zod";

const timePattern = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
const datePattern = /^\d{4}-\d{2}-\d{2}$/;

function isValidDateOnly(value: string) {
  if (!datePattern.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day)).toISOString().slice(0, 10) === value;
}

export const operatingHoursSchema = z
  .array(
    z.object({
      dayOfWeek: z.number().int().min(0).max(6),
      startTime: z.string().regex(timePattern, "Enter a valid start time"),
      endTime: z.string(),
      closesAtMidnight: z.boolean().optional().default(false),
    }),
  )
  .max(56, "Use no more than 56 windows total")
  .superRefine((windows, context) => {
    const counts = new Map<number, number>();
    for (const [index, window] of windows.entries()) {
      const count = (counts.get(window.dayOfWeek) ?? 0) + 1;
      counts.set(window.dayOfWeek, count);
      if (count > 8) {
        context.addIssue({
          code: "custom",
          path: [index, "dayOfWeek"],
          message: "Use no more than 8 windows per day",
        });
      }
    }

    const toMinutes = (time: string) => {
      const [hours, minutes] = time.split(":").map(Number);
      return hours * 60 + minutes;
    };

    for (const [index, window] of windows.entries()) {
      const start = toMinutes(window.startTime);
      const endValid = window.closesAtMidnight || timePattern.test(window.endTime);
      if (!endValid) {
        context.addIssue({
          code: "custom",
          path: [index, "endTime"],
          message: "Enter a valid closing time",
        });
        continue;
      }
      const end = window.closesAtMidnight ? 1440 : toMinutes(window.endTime);
      if (end <= start) {
        context.addIssue({
          code: "custom",
          path: [index, "endTime"],
          message: "Closing time must be after opening time",
        });
      }
      for (let otherIndex = 0; otherIndex < index; otherIndex += 1) {
        const other = windows[otherIndex];
        if (other.dayOfWeek !== window.dayOfWeek || (!other.closesAtMidnight && !timePattern.test(other.endTime))) continue;
        const otherStart = toMinutes(other.startTime);
        const otherEnd = other.closesAtMidnight ? 1440 : toMinutes(other.endTime);
        if (start < otherEnd && otherStart < end) {
          context.addIssue({
            code: "custom",
            path: [index, "startTime"],
            message: "This window overlaps another window on the same day",
          });
          break;
        }
      }
    }
  });

export type OperatingHoursInput = z.infer<typeof operatingHoursSchema>;

const expiryDaysSchema = z.preprocess(
  (value) => (value === "" || value === null || value === undefined ? null : Number(value)),
  z.number().int().min(1, "Use at least 1 day").max(3650, "Use no more than 3650 days").nullable(),
);

const requiredInteger = (label: string, minimum: number, maximum: number) =>
  z
    .string()
    .trim()
    .regex(/^\d+$/, `${label} is required`)
    .transform(Number)
    .pipe(z.number().int().min(minimum, `${label} is too small`).max(maximum, `${label} is too large`));

export const SLOT_INTERVAL_OPTIONS = [15, 30, 60, 90, 120] as const;

export const bookingPolicySchema = z
  .object({
    leadTimeHours: requiredInteger("Lead time", 0, 720),
    advanceWindowDays: requiredInteger("Advance window", 1, 365),
    slotIntervalMinutes: z.coerce
      .number()
      .int()
      .refine(
        (value) => (SLOT_INTERVAL_OPTIONS as readonly number[]).includes(value),
        "Choose a valid slot interval",
      ),
    cancellationCutoffHours: requiredInteger("Cancellation cutoff", 0, 720),
    manageLinkExpiryMode: z.enum(ManageLinkExpiryMode),
    manageLinkExpiryDays: expiryDaysSchema,
    onlineBookingEnabled: z.boolean(),
    enableServiceFirst: z.boolean(),
    enablePractitionerFirst: z.boolean(),
    defaultBookingJourney: z.enum(BookingJourney),
  })
  .superRefine((policy, context) => {
    if (policy.leadTimeHours > policy.advanceWindowDays * 24) {
      context.addIssue({
        code: "custom",
        path: ["advanceWindowDays"],
        message: "Advance window must be at least as long as the lead time",
      });
    }
    if (policy.manageLinkExpiryMode === ManageLinkExpiryMode.FIXED_DAYS && policy.manageLinkExpiryDays === null) {
      context.addIssue({
        code: "custom",
        path: ["manageLinkExpiryDays"],
        message: "Enter the number of days",
      });
    }
    if (policy.manageLinkExpiryMode !== ManageLinkExpiryMode.FIXED_DAYS && policy.manageLinkExpiryDays !== null) {
      context.addIssue({
        code: "custom",
        path: ["manageLinkExpiryDays"],
        message: "Only enter days when using a fixed lifetime",
      });
    }
    if (!policy.enableServiceFirst && !policy.enablePractitionerFirst) {
      context.addIssue({
        code: "custom",
        path: ["enableServiceFirst"],
        message: "Enable at least one booking journey",
      });
    }
    const defaultEnabled =
      policy.defaultBookingJourney === BookingJourney.SERVICE_FIRST
        ? policy.enableServiceFirst
        : policy.enablePractitionerFirst;
    if (!defaultEnabled) {
      context.addIssue({
        code: "custom",
        path: ["defaultBookingJourney"],
        message: "The default journey must be enabled",
      });
    }
  });

export type BookingPolicyInput = z.infer<typeof bookingPolicySchema>;

const dateOnlySchema = z
  .string()
  .refine(isValidDateOnly, "Enter a valid date");
const timeSchema = z.string().regex(timePattern, "Enter a valid time");

export const closureInputSchema = z
  .object({
    name: z.string().trim().max(120, "Name is too long"),
    startDate: dateOnlySchema,
    startTime: z.string(),
    endDate: dateOnlySchema,
    endTime: z.string(),
    endAtMidnight: z.boolean(),
    allDay: z.boolean(),
  })
  .superRefine((closure, context) => {
    if (closure.endDate < closure.startDate) {
      context.addIssue({ code: "custom", path: ["endDate"], message: "End date must be on or after start date" });
      return;
    }
    if (closure.allDay) return;

    const startTime = timeSchema.safeParse(closure.startTime);
    const endTime = closure.endAtMidnight ? { success: true as const, data: "24:00" } : timeSchema.safeParse(closure.endTime);
    if (!startTime.success) {
      context.addIssue({ code: "custom", path: ["startTime"], message: "Enter a valid start time" });
    }
    if (!endTime.success) {
      context.addIssue({ code: "custom", path: ["endTime"], message: "Enter a valid end time" });
    }
    if (!startTime.success || !endTime.success || closure.startDate !== closure.endDate) return;

    const minutes = (value: string) => {
      const [hours, minute] = value.split(":").map(Number);
      return hours * 60 + minute;
    };
    const endMinute = closure.endAtMidnight ? 1440 : minutes(closure.endTime);
    if (endMinute <= minutes(closure.startTime)) {
      context.addIssue({ code: "custom", path: ["endTime"], message: "End time must be after start time" });
    }
  });

export type ClosureInput = z.infer<typeof closureInputSchema>;

export const taxInputSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(80, "Name is too long"),
  ratePercent: z
    .string()
    .trim()
    .regex(/^\d{1,3}(?:\.\d{1,4})?$/, "Enter a percentage with up to 4 decimal places")
    .refine((value) => Number(value) <= 100, "Rate cannot exceed 100%"),
  sortOrder: z.coerce.number().int().min(0).max(999),
});

export type TaxInput = z.infer<typeof taxInputSchema>;

function minuteOfDay(time: string) {
  const [hours, minutes] = time.split(":").map(Number);
  return hours * 60 + minutes;
}

function dateAtUtcMidnight(date: string) {
  return new Date(`${date}T00:00:00.000Z`);
}

function closureRecord(input: ClosureInput) {
  return {
    name: input.name === "" ? null : input.name,
    startDate: dateAtUtcMidnight(input.startDate),
    startMinute: input.allDay ? 0 : minuteOfDay(input.startTime),
    endDate: dateAtUtcMidnight(input.endDate),
    endMinute: input.allDay || input.endAtMidnight ? 1440 : minuteOfDay(input.endTime),
  };
}

export async function ensureClinicSettings() {
  return prisma.clinicSettings.upsert({
    where: { id: 1 },
    create: {
      id: 1,
      name: "PrimeCare Massage Therapy",
      timezone: "America/Edmonton",
      currency: "CAD",
    },
    update: {},
  });
}

export async function getClinicSettings() {
  return ensureClinicSettings();
}

export async function listOperatingHours() {
  return prisma.clinicOperatingHours.findMany({
    orderBy: [{ dayOfWeek: "asc" }, { startMinute: "asc" }],
  });
}

export async function replaceOperatingHours(actorUserId: string, windows: OperatingHoursInput) {
  return prisma.$transaction(async (tx) => {
    await tx.clinicOperatingHours.deleteMany();
    if (windows.length > 0) {
      await tx.clinicOperatingHours.createMany({
        data: windows.map((window) => ({
          dayOfWeek: window.dayOfWeek,
          startMinute: minuteOfDay(window.startTime),
          endMinute: window.closesAtMidnight ? 1440 : minuteOfDay(window.endTime),
        })),
      });
    }
    await tx.clinicSettings.upsert({
      where: { id: 1 },
      create: { id: 1, name: "PrimeCare Massage Therapy", timezone: "America/Edmonton", currency: "CAD" },
      update: {},
    });
    await recordAuditEvent(
      {
        actorUserId,
        action: "clinic.availability.updated",
        targetType: "ClinicSettings",
        targetId: "1",
        metadata: { windowCount: windows.length },
      },
      tx,
    );
  });
}

export async function saveBookingPolicy(actorUserId: string, input: BookingPolicyInput) {
  return prisma.$transaction(async (tx) => {
    await tx.clinicSettings.upsert({
      where: { id: 1 },
      create: {
        id: 1,
        name: "PrimeCare Massage Therapy",
        timezone: "America/Edmonton",
        currency: "CAD",
        ...input,
      },
      update: input,
    });
    await recordAuditEvent(
      {
        actorUserId,
        action: "clinic.booking-policy.updated",
        targetType: "ClinicSettings",
        targetId: "1",
        metadata: {
          leadTimeHours: input.leadTimeHours,
          advanceWindowDays: input.advanceWindowDays,
          slotIntervalMinutes: input.slotIntervalMinutes,
          cancellationCutoffHours: input.cancellationCutoffHours,
          manageLinkExpiryMode: input.manageLinkExpiryMode,
          manageLinkExpiryDays: input.manageLinkExpiryDays,
          onlineBookingEnabled: input.onlineBookingEnabled,
          enableServiceFirst: input.enableServiceFirst,
          enablePractitionerFirst: input.enablePractitionerFirst,
          defaultBookingJourney: input.defaultBookingJourney,
          onlineRescheduling: false,
        },
      },
      tx,
    );
  });
}

export async function listClosures() {
  return prisma.clinicClosure.findMany({
    orderBy: [{ isActive: "desc" }, { startDate: "asc" }, { startMinute: "asc" }],
  });
}

export class ClinicConfigConflictError extends Error {}

function isUniqueViolation(error: unknown) {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
}

export async function createClosure(actorUserId: string, input: ClosureInput) {
  return prisma.$transaction(async (tx) => {
    const closure = await tx.clinicClosure.create({ data: closureRecord(input) });
    await recordAuditEvent(
      {
        actorUserId,
        action: "clinic.blackout.created",
        targetType: "ClinicClosure",
        targetId: closure.id,
        metadata: { name: closure.name, allDay: input.allDay },
      },
      tx,
    );
    return closure;
  });
}

export async function updateClosure(actorUserId: string, id: string, input: ClosureInput) {
  return prisma.$transaction(async (tx) => {
    const closure = await tx.clinicClosure.update({ where: { id }, data: closureRecord(input) });
    await recordAuditEvent(
      {
        actorUserId,
        action: "clinic.blackout.updated",
        targetType: "ClinicClosure",
        targetId: id,
        metadata: { name: closure.name, allDay: input.allDay },
      },
      tx,
    );
    return closure;
  });
}

export async function setClosureActive(actorUserId: string, id: string, isActive: boolean) {
  return prisma.$transaction(async (tx) => {
    const closure = await tx.clinicClosure.update({ where: { id }, data: { isActive } });
    await recordAuditEvent(
      {
        actorUserId,
        action: isActive ? "clinic.blackout.activated" : "clinic.blackout.deactivated",
        targetType: "ClinicClosure",
        targetId: id,
        metadata: { name: closure.name },
      },
      tx,
    );
    return closure;
  });
}

export async function listTaxes() {
  return prisma.tax.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }] });
}

export async function createTax(actorUserId: string, input: TaxInput) {
  try {
    return await prisma.$transaction(async (tx) => {
      const tax = await tx.tax.create({
        data: { ...input, name: input.name.trim(), ratePercent: input.ratePercent },
      });
      await recordAuditEvent(
        {
          actorUserId,
          action: "clinic.tax.created",
          targetType: "Tax",
          targetId: tax.id,
          metadata: { name: tax.name, ratePercent: tax.ratePercent.toString() },
        },
        tx,
      );
      return tax;
    });
  } catch (error) {
    if (isUniqueViolation(error)) throw new ClinicConfigConflictError("A tax with that name already exists.");
    throw error;
  }
}

export async function updateTax(actorUserId: string, id: string, input: TaxInput) {
  try {
    return await prisma.$transaction(async (tx) => {
      const tax = await tx.tax.update({
        where: { id },
        data: { ...input, name: input.name.trim(), ratePercent: input.ratePercent },
      });
      await recordAuditEvent(
        {
          actorUserId,
          action: "clinic.tax.updated",
          targetType: "Tax",
          targetId: id,
          metadata: { name: tax.name, ratePercent: tax.ratePercent.toString() },
        },
        tx,
      );
      return tax;
    });
  } catch (error) {
    if (isUniqueViolation(error)) throw new ClinicConfigConflictError("A tax with that name already exists.");
    throw error;
  }
}

export async function setTaxActive(actorUserId: string, id: string, isActive: boolean) {
  return prisma.$transaction(async (tx) => {
    const tax = await tx.tax.update({ where: { id }, data: { isActive } });
    await recordAuditEvent(
      {
        actorUserId,
        action: isActive ? "clinic.tax.activated" : "clinic.tax.deactivated",
        targetType: "Tax",
        targetId: id,
        metadata: { name: tax.name },
      },
      tx,
    );
    return tax;
  });
}
