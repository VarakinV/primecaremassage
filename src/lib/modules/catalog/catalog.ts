import { z } from "zod";

import { prisma } from "@/lib/db/prisma";

const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const categoryInputSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(80, "Name is too long"),
  slug: z
    .string()
    .trim()
    .min(1, "Slug is required")
    .max(80, "Slug is too long")
    .regex(slugPattern, "Use lowercase letters, numbers and hyphens only"),
  sortOrder: z.coerce.number().int("Sort order must be a whole number").min(0).max(999),
  isActive: z.boolean(),
});

export const serviceInputSchema = z
  .object({
    categoryId: z.uuid("Choose a valid category").nullable(),
    name: z.string().trim().min(1, "Name is required").max(120, "Name is too long"),
    slug: z
      .string()
      .trim()
      .min(1, "Slug is required")
      .max(120, "Slug is too long")
      .regex(slugPattern, "Use lowercase letters, numbers and hyphens only"),
    description: z.string().trim().max(1000, "Description is too long").nullable(),
    durations: z
      .array(
        z.object({
          durationMinutes: z.coerce
            .number()
            .int("Duration must be a whole number of minutes")
            .min(15, "Duration must be at least 15 minutes")
            .max(240, "Duration must be at most 240 minutes"),
          priceCad: z
            .string()
            .trim()
            .regex(/^\d{1,5}(\.\d{1,2})?$/, "Enter a price in dollars, for example 95 or 95.50"),
          isActive: z.boolean().default(true),
        }),
      )
      .min(1, "Add at least one duration")
      .max(10, "Use no more than 10 durations"),
    bufferBeforeMinutes: z.coerce.number().int().min(0, "Buffer cannot be negative").max(60, "Buffer is too long"),
    bufferAfterMinutes: z.coerce.number().int().min(0, "Buffer cannot be negative").max(60, "Buffer is too long"),
    isActive: z.boolean(),
    staffIds: z.array(z.uuid("Choose a valid therapist")).max(50),
  })
  .superRefine((input, context) => {
    const seen = new Set<number>();
    input.durations.forEach((duration, index) => {
      if (seen.has(duration.durationMinutes)) {
        context.addIssue({
          code: "custom",
          path: ["durations", index, "durationMinutes"],
          message: "This duration is already listed",
        });
      }
      seen.add(duration.durationMinutes);
    });
  });

export type CategoryInput = z.infer<typeof categoryInputSchema>;
export type ServiceInput = z.infer<typeof serviceInputSchema>;

export async function listCategories() {
  return prisma.serviceCategory.findMany({
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    include: { _count: { select: { services: true } } },
  });
}

export async function listServices() {
  return prisma.service.findMany({
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    include: {
      category: { select: { id: true, name: true, isActive: true } },
      staff: { select: { staffId: true } },
      durations: { orderBy: [{ sortOrder: "asc" }, { durationMinutes: "asc" }] },
    },
  });
}

export async function getService(id: string) {
  return prisma.service.findUnique({
    where: { id },
    include: {
      staff: { select: { staffId: true } },
      durations: { orderBy: [{ sortOrder: "asc" }, { durationMinutes: "asc" }] },
    },
  });
}

export function serviceRecordFromInput(input: ServiceInput) {
  const primary = input.durations[0];
  return {
    categoryId: input.categoryId,
    name: input.name,
    slug: input.slug,
    description: input.description && input.description.length > 0 ? input.description : null,
    durationMinutes: primary.durationMinutes,
    priceCad: primary.priceCad,
    bufferBeforeMinutes: input.bufferBeforeMinutes,
    bufferAfterMinutes: input.bufferAfterMinutes,
    isActive: input.isActive,
  };
}
