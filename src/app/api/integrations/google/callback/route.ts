import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";

import { prisma } from "@/lib/db/prisma";
import { getAuthContext } from "@/lib/modules/auth/guards";
import {
  exchangeCodeForTokens,
  fetchGoogleAccountEmail,
  saveStaffCalendarConnection,
} from "@/lib/modules/integrations/google/google-calendar";

function siteOrigin() {
  return (process.env.BETTER_AUTH_URL ?? process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");
}

export async function GET(request: NextRequest) {
  const origin = siteOrigin();
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const oauthError = url.searchParams.get("error");

  const cookieStore = await cookies();
  const expectedState = cookieStore.get("gcal_oauth_state")?.value;

  const redirectWithClearedState = (path: string) => {
    const response = NextResponse.redirect(new URL(path, origin));
    response.cookies.set("gcal_oauth_state", "", { path: "/api/integrations/google", maxAge: 0 });
    return response;
  };

  if (oauthError) return redirectWithClearedState("/staff/calendar?error=denied");
  if (!code || !state || !expectedState || state !== expectedState) {
    return redirectWithClearedState("/staff/calendar?error=state");
  }

  const context = await getAuthContext();
  if (!context) return NextResponse.redirect(new URL("/login?next=/staff/calendar", origin));
  const staff = await prisma.staffProfile.findUnique({ where: { userId: context.user.id }, select: { id: true } });
  if (!staff) return redirectWithClearedState("/staff/profile?error=no-profile");

  try {
    const tokens = await exchangeCodeForTokens(code);
    const accountEmail = await fetchGoogleAccountEmail(tokens.access_token);
    await saveStaffCalendarConnection({ staffId: staff.id, tokens, accountEmail });
    return redirectWithClearedState("/staff/calendar?connected=1");
  } catch (error) {
    console.error("Google callback failed", error instanceof Error ? error.name : "unknown error");
    return redirectWithClearedState("/staff/calendar?error=exchange");
  }
}
