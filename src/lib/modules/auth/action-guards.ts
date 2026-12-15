import { RoleName } from "@/generated/prisma/client";
import { getAuthContext, type AuthContext } from "@/lib/modules/auth/guards";

export class ForbiddenError extends Error {
  constructor() {
    super("You do not have permission to do that.");
    this.name = "ForbiddenError";
  }
}

export class UnauthenticatedError extends Error {
  constructor() {
    super("Sign in to continue.");
    this.name = "UnauthenticatedError";
  }
}

export async function requireRoleForAction(roles: RoleName[]): Promise<AuthContext> {
  const context = await getAuthContext();
  if (!context) throw new UnauthenticatedError();
  if (!context.roles.some((role) => roles.includes(role))) throw new ForbiddenError();
  return context;
}

export async function requireUserForAction(): Promise<AuthContext> {
  const context = await getAuthContext();
  if (!context) throw new UnauthenticatedError();
  return context;
}

export const requireAdminForAction = () => requireRoleForAction([RoleName.ADMIN]);
