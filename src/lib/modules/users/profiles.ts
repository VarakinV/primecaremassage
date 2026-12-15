import type { Prisma } from "@/generated/prisma/client";
import { RoleName } from "@/generated/prisma/client";
import { prisma } from "@/lib/db/prisma";

type Db = Prisma.TransactionClient;

const ROLE_DESCRIPTIONS: Record<RoleName, string> = {
  ADMIN: "Clinic administrator with full management permissions",
  STAFF: "Massage therapist with access to own calendar and assigned bookings",
  CLIENT: "Client account for booking and managing own appointments",
};

export async function ensureRoles(db: Db = prisma) {
  for (const name of Object.values(RoleName)) {
    await db.role.upsert({
      where: { name },
      create: { name, description: ROLE_DESCRIPTIONS[name] },
      update: {},
    });
  }
}

export async function assignRole(userId: string, name: RoleName, db: Db = prisma) {
  const role = await db.role.findUniqueOrThrow({ where: { name }, select: { id: true } });
  await db.userRole.upsert({
    where: { userId_roleId: { userId, roleId: role.id } },
    create: { userId, roleId: role.id },
    update: {},
  });
}

export function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

type ClientProfileInput = {
  userId: string;
  email: string;
  firstName: string;
  lastName: string;
  phone?: string | null;
};

export async function ensureClientAccount(input: ClientProfileInput) {
  const email = normalizeEmail(input.email);

  await prisma.$transaction(async (tx) => {
    const existing = await tx.clientProfile.findUnique({ where: { email }, select: { id: true } });

    if (!existing) {
      await tx.clientProfile.create({
        data: {
          userId: input.userId,
          email,
          firstName: input.firstName,
          lastName: input.lastName,
          phone: input.phone ?? null,
        },
      });
    }

    await assignRole(input.userId, RoleName.CLIENT, tx);
  });
}

export async function linkClientProfileAfterVerification(input: ClientProfileInput) {
  const email = normalizeEmail(input.email);

  const existing = await prisma.clientProfile.findUnique({ where: { email } });
  if (!existing) {
    await ensureClientAccount(input);
    return;
  }
  if (existing.userId === input.userId) return;
  if (existing.userId) {
    throw new Error("A client profile with this email is already linked to another account");
  }

  await prisma.clientProfile.update({
    where: { id: existing.id },
    data: { userId: input.userId },
  });
}
