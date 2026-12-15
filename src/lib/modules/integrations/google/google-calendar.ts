import { prisma } from "@/lib/db/prisma";
import { decryptToken, encryptToken } from "@/lib/modules/integrations/google/crypto";

const AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth";
const TOKEN_URL = "https://oauth2.googleapis.com/token";
const REVOKE_URL = "https://oauth2.googleapis.com/revoke";
const FREEBUSY_URL = "https://www.googleapis.com/calendar/v3/freeBusy";
const USERINFO_URL = "https://www.googleapis.com/oauth2/v3/userinfo";

export const GOOGLE_CALENDAR_SCOPES = [
  "openid",
  "email",
  "https://www.googleapis.com/auth/calendar.events",
  "https://www.googleapis.com/auth/calendar.events.freebusy",
];

export class GoogleCalendarNotConfiguredError extends Error {}

export class GoogleCalendarApiError extends Error {
  readonly status: number | null;
  readonly needsReconnect: boolean;
  constructor(message: string, options: { status?: number | null; needsReconnect?: boolean } = {}) {
    super(message);
    this.name = "GoogleCalendarApiError";
    this.status = options.status ?? null;
    this.needsReconnect = options.needsReconnect ?? false;
  }
}

type TokenResponse = {
  access_token: string;
  expires_in: number;
  refresh_token?: string;
  scope?: string;
  token_type?: string;
  id_token?: string;
  error?: string;
  error_description?: string;
};

export type BusyInterval = { start: Date; end: Date };
export type StaffBusyResult =
  | { status: "not_connected" }
  | { status: "error"; reason: "needs_reconnect" | "api_error" | "network" }
  | { status: "ok"; intervals: BusyInterval[] };

function clientConfig() {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  const redirectUri = process.env.GOOGLE_REDIRECT_URI;
  if (!clientId || !clientSecret || !redirectUri || !process.env.CALENDAR_TOKEN_ENCRYPTION_KEY) {
    throw new GoogleCalendarNotConfiguredError("Google Calendar is not configured.");
  }
  return { clientId, clientSecret, redirectUri };
}

export function buildGoogleAuthUrl(state: string) {
  const { clientId, redirectUri } = clientConfig();
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: GOOGLE_CALENDAR_SCOPES.join(" "),
    access_type: "offline",
    include_granted_scopes: "true",
    prompt: "consent",
    state,
  });
  return `${AUTH_URL}?${params.toString()}`;
}

async function tokenRequest(body: Record<string, string>): Promise<TokenResponse> {
  const response = await fetch(TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams(body).toString(),
    cache: "no-store",
  });
  const data = (await response.json()) as TokenResponse;
  if (!response.ok || data.error) {
    throw new Error(`Google token request failed: ${data.error ?? response.status}`);
  }
  return data;
}

export async function exchangeCodeForTokens(code: string) {
  const { clientId, clientSecret, redirectUri } = clientConfig();
  return tokenRequest({
    code,
    client_id: clientId,
    client_secret: clientSecret,
    redirect_uri: redirectUri,
    grant_type: "authorization_code",
  });
}

async function refreshAccessToken(refreshToken: string) {
  const { clientId, clientSecret } = clientConfig();
  return tokenRequest({
    refresh_token: refreshToken,
    client_id: clientId,
    client_secret: clientSecret,
    grant_type: "refresh_token",
  });
}

export async function fetchGoogleAccountEmail(accessToken: string) {
  const response = await fetch(USERINFO_URL, {
    headers: { Authorization: `Bearer ${accessToken}` },
    cache: "no-store",
  });
  if (!response.ok) return null;
  const data = (await response.json()) as { email?: string };
  return data.email ?? null;
}

export async function revokeGoogleToken(token: string) {
  await fetch(`${REVOKE_URL}?token=${encodeURIComponent(token)}`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    cache: "no-store",
  }).catch(() => undefined);
}

export async function saveStaffCalendarConnection(input: {
  staffId: string;
  tokens: TokenResponse;
  accountEmail: string | null;
}) {
  const { tokens } = input;
  if (!tokens.refresh_token) {
    throw new Error("Google did not return a refresh token. Remove access and try connecting again.");
  }
  const accessExpiresAt = new Date(Date.now() + tokens.expires_in * 1000);
  await prisma.staffCalendarIntegration.upsert({
    where: { staffId: input.staffId },
    create: {
      staffId: input.staffId,
      accountEmail: input.accountEmail,
      refreshTokenEnc: encryptToken(tokens.refresh_token),
      accessTokenEnc: encryptToken(tokens.access_token),
      accessTokenExpiresAt: accessExpiresAt,
      scope: tokens.scope ?? GOOGLE_CALENDAR_SCOPES.join(" "),
      status: "CONNECTED",
    },
    update: {
      accountEmail: input.accountEmail,
      refreshTokenEnc: encryptToken(tokens.refresh_token),
      accessTokenEnc: encryptToken(tokens.access_token),
      accessTokenExpiresAt: accessExpiresAt,
      scope: tokens.scope ?? GOOGLE_CALENDAR_SCOPES.join(" "),
      status: "CONNECTED",
      lastError: null,
    },
  });
}

async function markIntegrationError(id: string, error: string, reconnect: boolean) {
  await prisma.staffCalendarIntegration
    .update({
      where: { id },
      data: reconnect ? { status: "RECONNECT_REQUIRED", lastError: error } : { lastError: error },
    })
    .catch(() => undefined);
}

async function accessTokenFor(integration: {
  id: string;
  refreshTokenEnc: string;
  accessTokenEnc: string | null;
  accessTokenExpiresAt: Date | null;
  scope: string | null;
}) {
  if (
    integration.accessTokenEnc &&
    integration.accessTokenExpiresAt &&
    integration.accessTokenExpiresAt.getTime() > Date.now() + 60_000
  ) {
    return decryptToken(integration.accessTokenEnc);
  }
  const refreshToken = decryptToken(integration.refreshTokenEnc);
  const tokens = await refreshAccessToken(refreshToken);
  await prisma.staffCalendarIntegration.update({
    where: { id: integration.id },
    data: {
      accessTokenEnc: encryptToken(tokens.access_token),
      accessTokenExpiresAt: new Date(Date.now() + tokens.expires_in * 1000),
      scope: tokens.scope ?? integration.scope,
    },
  });
  return tokens.access_token;
}

export async function getStaffCalendarBusy(
  staffId: string,
  timeMin: Date,
  timeMax: Date,
  timeZone?: string,
): Promise<StaffBusyResult> {
  const integration = await prisma.staffCalendarIntegration.findUnique({ where: { staffId } });
  if (!integration) return { status: "not_connected" };
  if (integration.status !== "CONNECTED") return { status: "error", reason: "needs_reconnect" };

  try {
    const accessToken = await accessTokenFor(integration);
    const response = await fetch(FREEBUSY_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        timeMin: timeMin.toISOString(),
        timeMax: timeMax.toISOString(),
        timeZone: timeZone ?? "UTC",
        items: [{ id: integration.calendarId }],
      }),
      cache: "no-store",
    });

    if (response.status === 401 || response.status === 403) {
      await markIntegrationError(integration.id, `HTTP ${response.status}`, true);
      return { status: "error", reason: "needs_reconnect" };
    }
    if (!response.ok) {
      await markIntegrationError(integration.id, `HTTP ${response.status}`, false);
      return { status: "error", reason: "api_error" };
    }

    const data = (await response.json()) as {
      calendars?: Record<string, { busy?: Array<{ start: string; end: string }>; errors?: Array<{ reason?: string }> }>;
    };
    const calendar = data.calendars?.[integration.calendarId];
    if (calendar?.errors?.length) {
      await markIntegrationError(integration.id, calendar.errors[0]?.reason ?? "freebusy_error", false);
      return { status: "error", reason: "api_error" };
    }

    const intervals = (calendar?.busy ?? []).map((entry) => ({
      start: new Date(entry.start),
      end: new Date(entry.end),
    }));

    await prisma.staffCalendarIntegration
      .update({ where: { id: integration.id }, data: { lastSyncedAt: new Date(), lastError: null } })
      .catch(() => undefined);

    return { status: "ok", intervals };
  } catch (error) {
    await markIntegrationError(integration.id, error instanceof Error ? error.name : "unknown", false);
    return { status: "error", reason: "network" };
  }
}

export type CalendarEventInput = {
  summary: string;
  description?: string;
  location?: string;
  startIso: string;
  endIso: string;
  timeZone: string;
};

async function staffAccess(staffId: string) {
  const integration = await prisma.staffCalendarIntegration.findUnique({ where: { staffId } });
  if (!integration) throw new GoogleCalendarApiError("not_connected");
  if (integration.status !== "CONNECTED") throw new GoogleCalendarApiError("needs_reconnect", { needsReconnect: true });
  try {
    const accessToken = await accessTokenFor(integration);
    return { accessToken, calendarId: integration.calendarId, integrationId: integration.id };
  } catch {
    await markIntegrationError(integration.id, "refresh_failed", true);
    throw new GoogleCalendarApiError("refresh_failed", { needsReconnect: true });
  }
}

function eventRequestBody(input: CalendarEventInput) {
  return {
    summary: input.summary,
    description: input.description,
    location: input.location,
    start: { dateTime: input.startIso, timeZone: input.timeZone },
    end: { dateTime: input.endIso, timeZone: input.timeZone },
    reminders: { useDefault: true },
  };
}

async function eventResponse<T extends { id?: string; htmlLink?: string }>(
  response: Response,
  integrationId: string,
): Promise<T> {
  if (response.status === 401 || response.status === 403) {
    await markIntegrationError(integrationId, `HTTP ${response.status}`, true);
    throw new GoogleCalendarApiError("needs_reconnect", { status: response.status, needsReconnect: true });
  }
  if (!response.ok) {
    const text = await response.text().catch(() => "");
    await markIntegrationError(integrationId, `HTTP ${response.status}`, false);
    throw new GoogleCalendarApiError(text.slice(0, 200) || `HTTP ${response.status}`, { status: response.status });
  }
  return (await response.json()) as T;
}

function eventsUrl(calendarId: string, eventId?: string) {
  const base = `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events`;
  return eventId ? `${base}/${encodeURIComponent(eventId)}` : base;
}

export async function createStaffCalendarEvent(staffId: string, input: CalendarEventInput) {
  const { accessToken, calendarId, integrationId } = await staffAccess(staffId);
  const response = await fetch(eventsUrl(calendarId), {
    method: "POST",
    headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
    body: JSON.stringify(eventRequestBody(input)),
    cache: "no-store",
  });
  const data = await eventResponse<{ id?: string; htmlLink?: string }>(response, integrationId);
  if (!data.id) throw new GoogleCalendarApiError("missing_event_id");
  return { id: data.id, htmlLink: data.htmlLink ?? null };
}

export async function updateStaffCalendarEvent(staffId: string, eventId: string, input: CalendarEventInput) {
  const { accessToken, calendarId, integrationId } = await staffAccess(staffId);
  const response = await fetch(eventsUrl(calendarId, eventId), {
    method: "PATCH",
    headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
    body: JSON.stringify(eventRequestBody(input)),
    cache: "no-store",
  });
  const data = await eventResponse<{ id?: string; htmlLink?: string }>(response, integrationId);
  return { id: data.id ?? eventId, htmlLink: data.htmlLink ?? null };
}

export async function deleteStaffCalendarEvent(staffId: string, eventId: string) {
  const { accessToken, calendarId, integrationId } = await staffAccess(staffId);
  const response = await fetch(eventsUrl(calendarId, eventId), {
    method: "DELETE",
    headers: { Authorization: `Bearer ${accessToken}` },
    cache: "no-store",
  });
  if (response.status === 404 || response.status === 410) return;
  if (response.status === 401 || response.status === 403) {
    await markIntegrationError(integrationId, `HTTP ${response.status}`, true);
    throw new GoogleCalendarApiError("needs_reconnect", { status: response.status, needsReconnect: true });
  }
  if (!response.ok) {
    const text = await response.text().catch(() => "");
    await markIntegrationError(integrationId, `HTTP ${response.status}`, false);
    throw new GoogleCalendarApiError(text.slice(0, 200) || `HTTP ${response.status}`, { status: response.status });
  }
}

export async function getStaffCalendarEvent(staffId: string, eventId: string) {
  const { accessToken, calendarId } = await staffAccess(staffId);
  const response = await fetch(eventsUrl(calendarId, eventId), {
    headers: { Authorization: `Bearer ${accessToken}` },
    cache: "no-store",
  });
  if (!response.ok) {
    throw new GoogleCalendarApiError(`HTTP ${response.status}`, { status: response.status });
  }
  return (await response.json()) as {
    id: string;
    status?: string;
    summary?: string;
    start?: { dateTime?: string; timeZone?: string };
    end?: { dateTime?: string; timeZone?: string };
  };
}

export async function disconnectStaffCalendar(staffId: string) {
  const integration = await prisma.staffCalendarIntegration.findUnique({ where: { staffId } });
  if (!integration) return;
  try {
    await revokeGoogleToken(decryptToken(integration.refreshTokenEnc));
  } catch {
    // If the token cannot be decrypted or revoked, still remove the local connection.
  }
  await prisma.staffCalendarIntegration.delete({ where: { staffId } }).catch(() => undefined);
}
