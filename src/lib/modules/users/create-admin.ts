import { randomUUID } from "node:crypto";

import { hashPassword } from "better-auth/crypto";
import { z } from "zod";

import { RoleName } from "@/generated/prisma/client";
import { prisma } from "@/lib/db/prisma";
import { recordAuditEvent } from "@/lib/modules/audit/audit-log";
import { assignRole, ensureRoles, normalizeEmail } from "@/lib/modules/users/profiles";

const adminInputSchema = z.object({
  email: z
    .string()
    .trim()
    .pipe(z.email("Enter a valid email address").max(254, "Email is too long")),
  firstName: z.string().trim().min(1, "First name is required").max(60, "First name is too long"),
  lastName: z.string().trim().min(1, "Last name is required").max(60, "Last name is too long"),
  password: z
    .string()
    .min(12, "Password must be at least 12 characters")
    .max(128, "Password must be at most 128 characters"),
});

export type CreateAdminInput = z.input<typeof adminInputSchema>;

export async function createAdminAccount(input: CreateAdminInput) {
  const parsed = adminInputSchema.safeParse(input);
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Invalid admin details");
  }

  const { firstName, lastName, password } = parsed.data;
  const email = normalizeEmail(parsed.data.email);
  const userId = randomUUID();
  const passwordHash = await hashPassword(password);

  await prisma.$transaction(async (tx) => {
    const existing = await tx.user.findUnique({ where: { email }, select: { id: true } });
    if (existing) {
      throw new Error("An account with this email already exists. Roles are changed by an existing Admin.");
    }

    await ensureRoles(tx);

    await tx.user.create({
      data: {
        id: userId,
        name: `${firstName} ${lastName}`,
        email,
        emailVerified: true,
        firstName,
        lastName,
      },
    });

    await tx.account.create({
      data: {
        id: randomUUID(),
        accountId: userId,
        providerId: "credential",
        userId,
        password: passwordHash,
      },
    });

    await assignRole(userId, RoleName.ADMIN, tx);

    await recordAuditEvent(
      {
        actorUserId: userId,
        action: "admin.bootstrap",
        targetType: "User",
        targetId: userId,
        metadata: { role: RoleName.ADMIN },
      },
      tx,
    );
  });

  return { id: userId, email };
}
