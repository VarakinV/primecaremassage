import { NextResponse, type NextRequest } from "next/server";

import { processCalendarSyncJobs } from "@/lib/modules/integrations/google/calendar-sync";

export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  const authorization = request.headers.get("authorization");
  const querySecret = new URL(request.url).searchParams.get("secret");
  const authorized = Boolean(secret) && (authorization === `Bearer ${secret}` || querySecret === secret);
  if (!authorized) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const result = await processCalendarSyncJobs(50);
  return NextResponse.json(result);
}
