"use client";

import { ActionForm } from "@/components/admin/admin-forms";
import { disconnectCalendarAction } from "@/app/(staff)/staff/actions";

type Integration = {
  status: "CONNECTED" | "RECONNECT_REQUIRED" | "REVOKED";
  accountEmail: string | null;
  lastSyncedLabel: string | null;
  lastError: string | null;
} | null;

export function StaffCalendarCard({
  configured,
  integration,
  notice,
  scopeHasEvents,
}: {
  configured: boolean;
  integration: Integration;
  notice: { tone: "success" | "error"; message: string } | null;
  scopeHasEvents: boolean;
}) {
  return (
    <div className="rounded-2xl border border-line bg-white p-5 sm:p-6">
      <h1 className="font-display text-xl font-semibold text-ink">Google Calendar</h1>
      <p className="mt-1 text-sm text-muted">
        Connect your calendar so PrimeCare can read your busy times and avoid booking over them. Only free/busy
        information is read — event titles and details are never stored or shown.
      </p>

      {notice ? (
        <p
          role={notice.tone === "error" ? "alert" : "status"}
          className={`mt-4 rounded-xl px-4 py-3 text-sm ${
            notice.tone === "error"
              ? "border border-red-200 bg-red-50 text-red-800"
              : "border border-green-200 bg-green-50 text-green-800"
          }`}
        >
          {notice.message}
        </p>
      ) : null}

      {!configured ? (
        <p className="mt-4 rounded-xl border border-gold/40 bg-cream px-4 py-3 text-sm text-ink">
          Google Calendar is not configured on this deployment yet. An administrator needs to add the Google OAuth
          credentials.
        </p>
      ) : null}

      {integration && !scopeHasEvents ? (
        <p className="mt-4 rounded-xl border border-gold/40 bg-cream px-4 py-3 text-sm text-ink">
          Your current connection only allows reading busy times. Reconnect once to also let PrimeCare add, update, and
          remove appointment events on your calendar.
        </p>
      ) : null}

      {integration ? (
        <div className="mt-5 space-y-3 text-sm">
          <div className="flex items-center justify-between gap-3">
            <span className="text-muted">Connected account</span>
            <span className="font-medium text-ink">{integration.accountEmail ?? "Google Calendar"}</span>
          </div>
          <div className="flex items-center justify-between gap-3">
            <span className="text-muted">Status</span>
            <span
              className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                integration.status === "CONNECTED"
                  ? "bg-green-100 text-green-800"
                  : "bg-red-100 text-red-800"
              }`}
            >
              {integration.status === "CONNECTED" ? "Connected" : "Reconnect required"}
            </span>
          </div>
          {integration.lastSyncedLabel ? (
            <div className="flex items-center justify-between gap-3">
              <span className="text-muted">Last checked</span>
              <span className="text-ink">{integration.lastSyncedLabel}</span>
            </div>
          ) : null}
          {integration.lastError ? (
            <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
              {integration.status === "RECONNECT_REQUIRED"
                ? "Google no longer accepts this connection. Reconnect to restore availability checks."
                : `Last error: ${integration.lastError}`}
            </p>
          ) : null}

          <div className="flex flex-col gap-2 pt-2 sm:flex-row">
            <a
              href="/api/integrations/google/connect"
              className="inline-flex items-center justify-center rounded-full bg-olive px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-olive-dark"
            >
              Reconnect calendar
            </a>
          </div>
          <div className="pt-2">
            <ActionForm action={disconnectCalendarAction} submitLabel="Disconnect calendar">
              {() => (
                <p className="text-xs text-muted">
                  Disconnecting removes the stored tokens and stops busy-time checks for your appointments.
                </p>
              )}
            </ActionForm>
          </div>
        </div>
      ) : configured ? (
        <a
          href="/api/integrations/google/connect"
          className="mt-5 inline-flex items-center justify-center rounded-full bg-olive px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-olive-dark"
        >
          Connect Google Calendar
        </a>
      ) : null}
    </div>
  );
}
