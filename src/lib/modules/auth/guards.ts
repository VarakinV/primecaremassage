import { cache } from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";

import type { RoleName } from "@/generated/prisma/client";
import { auth } from "@/lib/auth/auth";
import { prisma } from "@/lib/db/prisma";

export type AuthContext = {
  user: {
    id: string;
    name: string;
    email: string;
    firstName: string | null;
    lastName: string | null;
    phone: string | null;
  };
  roles: RoleName[];
  avatarVersion: number | null;
};

export const getAuthContext = cache(async (): Promise<AuthContext | null> => {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return null;

  const user = session.user as typeof session.user & {
    firstName?: string | null;
    lastName?: string | null;
    phone?: string | null;
  };

  const roleRows = await prisma.userRole.findMany({
    where: { userId: user.id },
    include: { role: { select: { name: true } } },
  });
  const profile = await prisma.user.findUnique({
    where: { id: user.id },
    select: { avatarUpdatedAt: true },
  });

  return {
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      firstName: user.firstName ?? null,
      lastName: user.lastName ?? null,
      phone: user.phone ?? null,
    },
    roles: roleRows.map((row) => row.role.name),
    avatarVersion: profile?.avatarUpdatedAt ? profile.avatarUpdatedAt.getTime() : null,
  };
});

export async function requireAuth(next = "/portal"): Promise<AuthContext> {
  const context = await getAuthContext();
  if (!context) {
    redirect(`/login?next=${encodeURIComponent(next)}`);
  }
  return context;
}

export async function requireRole(roles: RoleName[], next = "/portal"): Promise<AuthContext> {
  const context = await requireAuth(next);
  if (!context.roles.some((role) => roles.includes(role))) {
    redirect("/portal");
  }
  return context;
}
