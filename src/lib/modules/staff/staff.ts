import { randomBytes, randomUUID } from "node:crypto";

import { hashPassword } from "better-auth/crypto";
import { z } from "zod";

import { RoleName, StaffGender } from "@/generated/prisma/client";
import { prisma } from "@/lib/db/prisma";
import { recordAuditEvent } from "@/lib/modules/audit/audit-log";
import { assignRole, ensureRoles, normalizeEmail } from "@/lib/modules/users/profiles";
import { CatalogConflictError } from "@/lib/modules/catalog/catalog-actions";

export const staffInputSchema = z.object({
  displayName: z.string().trim().min(1, "Display name is required").max(80, "Display name is too long"),
  firstName: z.string().trim().min(1, "First name is required").max(60, "First name is too long"),
  lastName: z.string().trim().min(1, "Last name is required").max(60, "Last name is too long"),
  email: z
    .string()
    .trim()
    .max(254, "Email is too long")
    .pipe(z.email("Enter a valid email address")),
  gender: z.enum(StaffGender, { error: "Choose a gender value" }),
});

export type StaffInput = z.infer<typeof staffInputSchema>;

export const selfStaffProfileSchema = z.object({
  displayName: z.string().trim().min(1, "Display name is required").max(80, "Display name is too long"),
  gender: z.enum(StaffGender, { error: "Choose a gender value" }),
});

export type SelfStaffProfileInput = z.infer<typeof selfStaffProfileSchema>;

export async function createSelfStaffProfile(
  actorUserId: string,
  input: SelfStaffProfileInput,
) {
  return prisma.$transaction(async (tx) => {
    const existing = await tx.staffProfile.findUnique({ where: { userId: actorUserId }, select: { id: true } });
    if (existing) {
      throw new CatalogConflictError("You already have a therapist profile.");
    }

    await ensureRoles(tx);
    await assignRole(actorUserId, RoleName.STAFF, tx);

    const staff = await tx.staffProfile.create({
      data: {
        userId: actorUserId,
        displayName: input.displayName.trim(),
        gender: input.gender,
      },
    });

    await recordAuditEvent(
      {
        actorUserId,
        action: "staff.self-profile.created",
        targetType: "StaffProfile",
        targetId: staff.id,
      },
      tx,
    );

    return staff;
  });
}

export async function listStaff() {
  return prisma.staffProfile.findMany({
    orderBy: [{ isActive: "desc" }, { displayName: "asc" }],
    include: {
      user: { select: { email: true, emailVerified: true } },
      services: { select: { serviceId: true } },
    },
  });
}

export async function createStaff(actorUserId: string, input: StaffInput) {
  const email = normalizeEmail(input.email);
  const userId = randomUUID();
  const placeholderPasswordHash = await hashPassword(randomBytes(32).toString("base64url"));

  return prisma.$transaction(async (tx) => {
    const existing = await tx.user.findUnique({ where: { email }, select: { id: true } });
    if (existing) {
      throw new CatalogConflictError("An account with that email already exists.");
    }

    await ensureRoles(tx);

    await tx.user.create({
      data: {
        id: userId,
        name: `${input.firstName.trim()} ${input.lastName.trim()}`,
        email,
        emailVerified: false,
        firstName: input.firstName.trim(),
        lastName: input.lastName.trim(),
      },
    });

    await tx.account.create({
      data: {
        id: randomUUID(),
        accountId: userId,
        providerId: "credential",
        userId,
        password: placeholderPasswordHash,
      },
    });

    await assignRole(userId, RoleName.STAFF, tx);

    const staff = await tx.staffProfile.create({
      data: {
        userId,
        displayName: input.displayName.trim(),
        gender: input.gender,
      },
    });

    await recordAuditEvent(
      {
        actorUserId,
        action: "staff.created",
        targetType: "StaffProfile",
        targetId: staff.id,
        metadata: { gender: input.gender },
      },
      tx,
    );

    return { staff, email };
  });
}

export async function updateStaff(
  actorUserId: string,
  staffId: string,
  input: Pick<StaffInput, "displayName" | "gender">,
) {
  return prisma.$transaction(async (tx) => {
    const before = await tx.staffProfile.findUniqueOrThrow({ where: { id: staffId } });
    const staff = await tx.staffProfile.update({
      where: { id: staffId },
      data: { displayName: input.displayName.trim(), gender: input.gender },
    });
    const changes: string[] = [];
    if (before.displayName !== staff.displayName) changes.push("displayName");
    if (before.gender !== staff.gender) changes.push("gender");
    if (changes.length > 0) {
      await recordAuditEvent(
        {
          actorUserId,
          action: "staff.updated",
          targetType: "StaffProfile",
          targetId: staffId,
          metadata: { changedFields: changes },
        },
        tx,
      );
    }
    return staff;
  });
}

export async function setStaffActive(actorUserId: string, staffId: string, isActive: boolean) {
  return prisma.$transaction(async (tx) => {
    const staff = await tx.staffProfile.update({ where: { id: staffId }, data: { isActive } });
    await recordAuditEvent(
      {
        actorUserId,
        action: isActive ? "staff.activated" : "staff.deactivated",
        targetType: "StaffProfile",
        targetId: staffId,
      },
      tx,
    );
    return staff;
  });
}
