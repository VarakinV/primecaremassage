import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";

import { prisma } from "@/lib/db/prisma";
import { getAuthContext } from "@/lib/modules/auth/guards";
import { isGoogleCalendarConfigured } from "@/lib/modules/integrations/google/crypto";
import { buildGoogleAuthUrl, GoogleCalendarNotConfiguredError } from "@/lib/modules/integrations/google/google-calendar";

function siteOrigin() {
  return (process.env.BETTER_AUTH_URL ?? process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");
}

export async function GET() {
  const origin = siteOrigin();
  const context = await getAuthContext();
  if (!context) {
    return NextResponse.redirect(new URL("/login?next=/staff/calendar", origin));
  }
  const staff = await prisma.staffProfile.findUnique({ where: { userId: context.user.id }, select: { id: true } });
  if (!staff) {
    return NextResponse.redirect(new URL("/staff/profile?error=no-profile", origin));
  }
  if (!isGoogleCalendarConfigured()) {
    return NextResponse.redirect(new URL("/staff/calendar?error=not_configured", origin));
  }

  const state = randomBytes(32).toString("base64url");
  const cookieStore = await cookies();
  cookieStore.set("gcal_oauth_state", state, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/api/integrations/google",
    maxAge: 600,
  });

  try {
    return NextResponse.redirect(buildGoogleAuthUrl(state));
  } catch (error) {
    if (error instanceof GoogleCalendarNotConfiguredError) {
      return NextResponse.redirect(new URL("/staff/calendar?error=not_configured", origin));
    }
    console.error("Google connect failed", error instanceof Error ? error.name : "unknown error");
    return NextResponse.redirect(new URL("/staff/calendar?error=connect", origin));
  }
}
