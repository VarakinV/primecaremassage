import { betterAuth, type User } from "better-auth";
import { APIError, createAuthMiddleware } from "better-auth/api";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { nextCookies } from "better-auth/next-js";
import { after } from "next/server";

import { prisma } from "@/lib/db/prisma";
import {
  sendPasswordResetEmail,
  sendVerificationEmail,
} from "@/lib/modules/notifications/auth-emails";
import {
  ensureClientAccount,
  linkClientProfileAfterVerification,
} from "@/lib/modules/users/profiles";
import { passwordSchema, registrationSchema } from "@/lib/validation/credentials";

type AdditionalUserFields = {
  firstName?: string | null;
  lastName?: string | null;
  phone?: string | null;
};

function toClientProfileInput(user: User) {
  const extra = user as User & AdditionalUserFields;
  const nameParts = user.name.trim().split(/\s+/);
  return {
    userId: user.id,
    email: user.email,
    firstName: extra.firstName ?? nameParts[0] ?? "",
    lastName: extra.lastName ?? nameParts.slice(1).join(" "),
    phone: extra.phone ?? null,
  };
}

export const auth = betterAuth({
  appName: "PrimeCare Massage Therapy",
  database: prismaAdapter(prisma, { provider: "postgresql" }),
  advanced: {
    database: {
      generateId: "uuid",
    },
  },
  user: {
    additionalFields: {
      firstName: { type: "string", required: false, input: true },
      lastName: { type: "string", required: false, input: true },
      phone: { type: "string", required: false, input: true },
    },
  },
  emailAndPassword: {
    enabled: true,
    requireEmailVerification: true,
    minPasswordLength: 12,
    maxPasswordLength: 128,
    sendResetPassword: async ({ user, url }) => {
      after(() => sendPasswordResetEmail(user.email, url));
    },
  },
  emailVerification: {
    sendOnSignUp: true,
    sendOnSignIn: true,
    autoSignInAfterVerification: true,
    sendVerificationEmail: async ({ user, url }) => {
      after(() => sendVerificationEmail(user.email, url));
    },
    afterEmailVerification: async (user) => {
      try {
        await linkClientProfileAfterVerification(toClientProfileInput(user));
      } catch (error) {
        console.error("Client profile linking after verification failed", error);
      }
    },
  },
  databaseHooks: {
    user: {
      create: {
        after: async (user) => {
          await ensureClientAccount(toClientProfileInput(user));
        },
      },
    },
  },
  hooks: {
    before: createAuthMiddleware(async (ctx) => {
      const body = (ctx.body ?? {}) as Record<string, unknown>;

      if (ctx.path === "/sign-up/email") {
        const check = registrationSchema.safeParse({
          firstName: body.firstName,
          lastName: body.lastName,
          email: body.email,
          phone: body.phone ?? "",
          password: body.password,
          confirm: body.password ?? "",
        });
        if (!check.success) {
          throw new APIError("BAD_REQUEST", {
            code: "VALIDATION_ERROR",
            message: check.error.issues[0]?.message ?? "Check your details and try again",
          });
        }
      }

      if (ctx.path === "/reset-password" || ctx.path === "/change-password") {
        const check = passwordSchema.safeParse(body.newPassword);
        if (!check.success) {
          throw new APIError("BAD_REQUEST", {
            code: "WEAK_PASSWORD",
            message: check.error.issues[0]?.message ?? "Choose a stronger password",
          });
        }
      }
    }),
  },
  plugins: [nextCookies()],
});

export type Session = typeof auth.$Infer.Session;
