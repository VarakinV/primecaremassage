import { Prisma, RoleName } from "@/generated/prisma/client";
import { prisma } from "@/lib/db/prisma";
import { recordAuditEvent } from "@/lib/modules/audit/audit-log";
import { assignRole, ensureRoles, normalizeEmail } from "@/lib/modules/users/profiles";
import { emailSchema, nameField, phoneSchema } from "@/lib/validation/credentials";
import { z } from "zod";

export const createClientSchema = z.object({
  firstName: nameField("First name"),
  lastName: nameField("Last name"),
  email: emailSchema,
  phone: phoneSchema,
});

export const updateClientSchema = z.object({
  firstName: nameField("First name"),
  lastName: nameField("Last name"),
  phone: phoneSchema,
});

export type CreateClientInput = z.infer<typeof createClientSchema>;
export type UpdateClientInput = z.infer<typeof updateClientSchema>;

export class ClientConflictError extends Error {}

function isUniqueViolation(error: unknown) {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
}

export async function listClients() {
  const now = new Date();
  const clients = await prisma.clientProfile.findMany({
    orderBy: [{ createdAt: "desc" }, { lastName: "asc" }, { firstName: "asc" }],
    include: {
      user: { select: { id: true, emailVerified: true, avatarUpdatedAt: true } },
      invitations: {
        orderBy: { createdAt: "desc" },
        take: 1,
        select: { expiresAt: true, consumedAt: true, revokedAt: true },
      },
    },
  });

  return clients.map((client) => {
    const latest = client.invitations[0] ?? null;
    return {
      ...client,
      hasActiveInvitation: Boolean(
        latest && !latest.consumedAt && !latest.revokedAt && latest.expiresAt > now,
      ),
    };
  });
}

export async function createClient(actorUserId: string, input: CreateClientInput) {
  const email = normalizeEmail(input.email);

  try {
    return await prisma.$transaction(async (tx) => {
      const existingProfile = await tx.clientProfile.findUnique({ where: { email }, select: { id: true } });
      if (existingProfile) {
        throw new ClientConflictError("A client with that email already exists.");
      }

      const existingUser = await tx.user.findUnique({
        where: { email },
        select: { id: true, emailVerified: true },
      });
      if (existingUser && !existingUser.emailVerified) {
        throw new ClientConflictError("That email belongs to an unverified account. Have the client verify it before adding them here.");
      }

      if (existingUser) {
        await ensureRoles(tx);
        await assignRole(existingUser.id, RoleName.CLIENT, tx);
      }

      const client = await tx.clientProfile.create({
        data: {
          userId: existingUser?.id ?? null,
          email,
          firstName: input.firstName.trim(),
          lastName: input.lastName.trim(),
          phone: input.phone.trim() || null,
        },
      });

      await recordAuditEvent(
        {
          actorUserId,
          action: "client.created",
          targetType: "ClientProfile",
          targetId: client.id,
          metadata: { linkedAccount: Boolean(existingUser) },
        },
        tx,
      );

      return client;
    });
  } catch (error) {
    if (error instanceof ClientConflictError) throw error;
    if (isUniqueViolation(error)) throw new ClientConflictError("A client with that email already exists.");
    throw error;
  }
}

export async function updateClient(actorUserId: string, id: string, input: UpdateClientInput) {
  return prisma.$transaction(async (tx) => {
    const before = await tx.clientProfile.findUniqueOrThrow({ where: { id } });
    const firstName = input.firstName.trim();
    const lastName = input.lastName.trim();
    const phone = input.phone.trim() || null;
    const changedFields: string[] = [];
    if (before.firstName !== firstName) changedFields.push("firstName");
    if (before.lastName !== lastName) changedFields.push("lastName");
    if (before.phone !== phone) changedFields.push("phone");

    const client = await tx.clientProfile.update({
      where: { id },
      data: { firstName, lastName, phone },
    });

    if (client.userId) {
      await tx.user.update({
        where: { id: client.userId },
        data: { firstName, lastName, phone, name: `${firstName} ${lastName}` },
      });
    }

    if (changedFields.length > 0) {
      await recordAuditEvent(
        {
          actorUserId,
          action: "client.updated",
          targetType: "ClientProfile",
          targetId: id,
          metadata: { changedFields },
        },
        tx,
      );
    }
    return client;
  });
}

export async function setClientActive(actorUserId: string, id: string, isActive: boolean) {
  return prisma.$transaction(async (tx) => {
    const client = await tx.clientProfile.update({ where: { id }, data: { isActive } });
    await recordAuditEvent(
      {
        actorUserId,
        action: isActive ? "client.activated" : "client.deactivated",
        targetType: "ClientProfile",
        targetId: id,
      },
      tx,
    );
    return client;
  });
}
