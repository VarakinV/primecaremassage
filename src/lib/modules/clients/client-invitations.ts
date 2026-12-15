import { createHash, randomBytes, randomUUID } from "node:crypto";

import { hashPassword } from "better-auth/crypto";
import { Prisma, RoleName } from "@/generated/prisma/client";
import { prisma } from "@/lib/db/prisma";
import { recordAuditEvent } from "@/lib/modules/audit/audit-log";
import { assignRole, ensureRoles } from "@/lib/modules/users/profiles";

const INVITATION_LIFETIME_DAYS = 7;

export class ClientInvitationError extends Error {}

function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

function siteOrigin() {
  const value = process.env.BETTER_AUTH_URL ?? process.env.NEXT_PUBLIC_SITE_URL;
  if (!value) throw new Error("BETTER_AUTH_URL is not configured");
  return new URL(value).origin;
}

export async function getClientInvitationPreview(token: string) {
  if (!token || token.length > 256) return null;
  const invitation = await prisma.clientInvitation.findUnique({
    where: { tokenHash: hashToken(token) },
    include: {
      clientProfile: {
        select: { email: true, firstName: true, lastName: true, userId: true, isActive: true },
      },
    },
  });

  if (
    !invitation ||
    invitation.consumedAt ||
    invitation.revokedAt ||
    invitation.expiresAt <= new Date() ||
    invitation.clientProfile.userId ||
    !invitation.clientProfile.isActive
  ) {
    return null;
  }

  return {
    email: invitation.clientProfile.email,
    firstName: invitation.clientProfile.firstName,
    expiresAt: invitation.expiresAt,
  };
}

export type PreparedClientInvitation =
  | { kind: "account-exists" }
  | {
      kind: "invitation";
      invitationId: string;
      clientProfileId: string;
      email: string;
      firstName: string;
      token: string;
      url: string;
      expiresAt: Date;
    };

export async function prepareClientInvitation(
  actorUserId: string | null,
  clientProfileId: string,
  linkVerifiedExistingAccount = false,
): Promise<PreparedClientInvitation> {
  const token = randomBytes(32).toString("base64url");
  const tokenHash = hashToken(token);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + INVITATION_LIFETIME_DAYS * 24 * 60 * 60 * 1000);

  return prisma.$transaction(async (tx) => {
    const client = await tx.clientProfile.findUniqueOrThrow({ where: { id: clientProfileId } });
    if (client.userId) return { kind: "account-exists" };

    const existingUser = await tx.user.findUnique({
      where: { email: client.email },
      select: { id: true, emailVerified: true },
    });
    if (existingUser) {
      if (!linkVerifiedExistingAccount) return { kind: "account-exists" };
      if (!existingUser.emailVerified) {
        throw new ClientInvitationError("That email belongs to an unverified account. The client must verify it before linking.");
      }
      await ensureRoles(tx);
      await assignRole(existingUser.id, RoleName.CLIENT, tx);
      await tx.clientProfile.update({ where: { id: clientProfileId }, data: { userId: existingUser.id } });
      await recordAuditEvent(
        {
          actorUserId,
          action: "client.account.linked",
          targetType: "ClientProfile",
          targetId: clientProfileId,
          metadata: { linkedExistingAccount: true },
        },
        tx,
      );
      return { kind: "account-exists" };
    }

    await tx.clientInvitation.updateMany({
      where: { clientProfileId, consumedAt: null, revokedAt: null },
      data: { revokedAt: now },
    });

    const invitation = await tx.clientInvitation.create({
      data: {
        clientProfileId,
        tokenHash,
        expiresAt,
        createdByUserId: actorUserId,
      },
    });
    await recordAuditEvent(
      {
        actorUserId,
        action: "client.invitation.created",
        targetType: "ClientInvitation",
        targetId: invitation.id,
        metadata: { clientProfileId, lifetimeDays: INVITATION_LIFETIME_DAYS },
      },
      tx,
    );

    const url = new URL("/accept-invitation", siteOrigin());
    url.searchParams.set("token", token);
    url.searchParams.set("email", client.email);

    return {
      kind: "invitation",
      invitationId: invitation.id,
      clientProfileId,
      email: client.email,
      firstName: client.firstName,
      token,
      url: url.toString(),
      expiresAt,
    };
  });
}

export async function acceptClientInvitation(token: string, password: string) {
  const tokenHash = hashToken(token);
  const preview = await prisma.clientInvitation.findUnique({
    where: { tokenHash },
    include: { clientProfile: { select: { userId: true, isActive: true } } },
  });
  if (
    !preview ||
    preview.consumedAt ||
    preview.revokedAt ||
    preview.expiresAt <= new Date() ||
    preview.clientProfile.userId ||
    !preview.clientProfile.isActive
  ) {
    throw new ClientInvitationError("This invitation is invalid or has expired. Ask the clinic to send a new one.");
  }

  const userId = randomUUID();
  const passwordHash = await hashPassword(password);
  const now = new Date();

  try {
    return await prisma.$transaction(async (tx) => {
      const invitation = await tx.clientInvitation.findUnique({
        where: { tokenHash },
        include: { clientProfile: true },
      });
      if (
        !invitation ||
        invitation.consumedAt ||
        invitation.revokedAt ||
        invitation.expiresAt <= now ||
        !invitation.clientProfile.isActive
      ) {
        throw new ClientInvitationError("This invitation is invalid or has expired. Ask the clinic to send a new one.");
      }
      if (invitation.clientProfile.userId) {
        throw new ClientInvitationError("This client account has already been set up. Sign in instead.");
      }

      const existingUser = await tx.user.findUnique({
        where: { email: invitation.clientProfile.email },
        select: { id: true },
      });
      if (existingUser) {
        throw new ClientInvitationError("An account already exists for this email. Sign in instead.");
      }

      await ensureRoles(tx);
      await tx.user.create({
        data: {
          id: userId,
          name: `${invitation.clientProfile.firstName} ${invitation.clientProfile.lastName}`,
          email: invitation.clientProfile.email,
          emailVerified: true,
          firstName: invitation.clientProfile.firstName,
          lastName: invitation.clientProfile.lastName,
          phone: invitation.clientProfile.phone,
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
      await assignRole(userId, RoleName.CLIENT, tx);
      await tx.clientProfile.update({ where: { id: invitation.clientProfileId }, data: { userId } });
      await tx.clientInvitation.update({ where: { id: invitation.id }, data: { consumedAt: now } });
      await recordAuditEvent(
        {
          actorUserId: userId,
          action: "client.invitation.accepted",
          targetType: "ClientProfile",
          targetId: invitation.clientProfileId,
        },
        tx,
      );

      return { email: invitation.clientProfile.email };
    });
  } catch (error) {
    if (error instanceof ClientInvitationError) throw error;
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      throw new ClientInvitationError("This invitation has already been used. Sign in or ask the clinic for help.");
    }
    throw error;
  }
}

export async function recordClientInvitationSent(
  actorUserId: string | null,
  invitationId: string,
  clientProfileId: string,
) {
  await prisma.$transaction(async (tx) => {
    await recordAuditEvent(
      {
        actorUserId,
        action: "client.invitation.sent",
        targetType: "ClientInvitation",
        targetId: invitationId,
        metadata: { clientProfileId },
      },
      tx,
    );
  });
}

export async function revokeUndeliveredClientInvitation(
  actorUserId: string | null,
  invitationId: string,
  clientProfileId: string,
) {
  await prisma.$transaction(async (tx) => {
    await tx.clientInvitation.updateMany({
      where: { id: invitationId, consumedAt: null, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    await recordAuditEvent(
      {
        actorUserId,
        action: "client.invitation.delivery-failed",
        targetType: "ClientInvitation",
        targetId: invitationId,
        metadata: { clientProfileId },
      },
      tx,
    );
  });
}
