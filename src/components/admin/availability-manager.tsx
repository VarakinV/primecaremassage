"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Trash2 } from "lucide-react";

import { saveBookingPolicyAction, saveOperatingHoursAction } from "@/app/(admin)/admin/clinic-actions";
import { ActionForm, TextField } from "@/components/admin/admin-forms";
import { inputClass, labelClass } from "@/components/auth/field";

type ManageLinkExpiryMode = "APPOINTMENT_START" | "APPOINTMENT_END" | "FIXED_DAYS";

type HoursWindow = {
  dayOfWeek: number;
  startMinute: number;
  endMinute: number;
};

type EditableWindow = {
  key: string;
  dayOfWeek: number;
  startTime: string;
  endTime: string;
};

type BookingSettings = {
  timezone: string;
  leadTimeHours: number | null;
  advanceWindowDays: number | null;
  slotIntervalMinutes: number;
  cancellationCutoffHours: number;
  manageLinkExpiryMode: ManageLinkExpiryMode;
  manageLinkExpiryDays: number | null;
  onlineBookingEnabled: boolean;
  enableServiceFirst: boolean;
  enablePractitionerFirst: boolean;
  defaultBookingJourney: "SERVICE_FIRST" | "PRACTITIONER_FIRST";
};

const weekdayOrder = [1, 2, 3, 4, 5, 6, 0];
const weekdays = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

function minuteToTime(value: number) {
  const hours = Math.floor(value / 60).toString().padStart(2, "0");
  const minutes = (value % 60).toString().padStart(2, "0");
  return `${hours}:${minutes}`;
}

export function AvailabilityManager({
  settings,
  windows,
}: {
  settings: BookingSettings;
  windows: HoursWindow[];
}) {
  const router = useRouter();
  const [nextKey, setNextKey] = useState(0);
  const [editableWindows, setEditableWindows] = useState<EditableWindow[]>(() =>
    windows.map((window, index) => ({
      key: `saved-${index}`,
      dayOfWeek: window.dayOfWeek,
      startTime: minuteToTime(window.startMinute),
      endTime: minuteToTime(Math.min(window.endMinute, 1439)),
    })),
  );
  const [expiryMode, setExpiryMode] = useState(settings.manageLinkExpiryMode);

  const windowsJson = useMemo(
    () => JSON.stringify(editableWindows.map(({ dayOfWeek, startTime, endTime }) => ({
      dayOfWeek,
      startTime,
      endTime,
    }))),
    [editableWindows],
  );

  function updateWindow(key: string, patch: Partial<EditableWindow>) {
    setEditableWindows((current) => current.map((window) => (window.key === key ? { ...window, ...patch } : window)));
  }

  function addWindow(dayOfWeek: number) {
    setEditableWindows((current) => [
      ...current,
      { key: `new-${nextKey}`, dayOfWeek, startTime: "", endTime: "" },
    ]);
    setNextKey((value) => value + 1);
  }

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-line bg-white p-5 sm:p-6">
        <div>
          <h1 className="font-display text-2xl font-semibold text-ink">Availability</h1>
          <p className="mt-1 text-sm text-muted">
            Set clinic-wide opening windows. Add more than one window on a day for breaks. Times use {settings.timezone}.
          </p>
        </div>

        <div className="mt-6 space-y-3">
          {weekdayOrder.map((dayOfWeek) => {
            const dayWindows = editableWindows
              .map((window, index) => ({ window, index }))
              .filter(({ window }) => window.dayOfWeek === dayOfWeek);

            return (
              <section key={dayOfWeek} aria-labelledby={`weekday-${dayOfWeek}`} className="rounded-xl border border-line p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2 id={`weekday-${dayOfWeek}`} className="font-semibold text-ink">
                    {weekdays[dayOfWeek]}
                  </h2>
                  <button
                    type="button"
                    onClick={() => addWindow(dayOfWeek)}
                    className="inline-flex items-center gap-1.5 rounded-full border border-olive px-3 py-1.5 text-xs font-semibold text-olive transition-colors hover:bg-sage"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden />
                    Add window
                  </button>
                </div>

                {dayWindows.length === 0 ? (
                  <p className="mt-3 text-sm text-muted">Closed — no time windows set.</p>
                ) : (
                  <div className="mt-3 space-y-2">
                    {dayWindows.map(({ window }) => (
                      <div key={window.key} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] items-end gap-2 sm:max-w-2xl sm:gap-3">
                        <TimeField
                          id={`start-${window.key}`}
                          label="Opens"
                          name={`start-${window.key}`}
                          value={window.startTime}
                          onChange={(value) => updateWindow(window.key, { startTime: value })}
                          required
                        />
                        <TimeField
                          id={`end-${window.key}`}
                          label="Closes"
                          name={`end-${window.key}`}
                          value={window.endTime}
                          onChange={(value) => updateWindow(window.key, { endTime: value })}
                          required
                        />
                        <button
                          type="button"
                          onClick={() => setEditableWindows((current) => current.filter((item) => item.key !== window.key))}
                          aria-label={`Remove ${weekdays[dayOfWeek]} time window`}
                          title="Remove window"
                          className="mb-0.5 rounded-lg p-2 text-muted transition-colors hover:bg-red-50 hover:text-red-700"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            );
          })}
        </div>

        <div className="mt-5">
          <ActionForm
            action={saveOperatingHoursAction}
            submitLabel="Save clinic hours"
            onSuccess={() => router.refresh()}
          >
            {() => <input type="hidden" name="windows" value={windowsJson} />}
          </ActionForm>
        </div>
      </section>

      <section className="rounded-2xl border border-line bg-white p-5 sm:p-6">
        <h2 className="font-display text-xl font-semibold text-ink">Booking rules</h2>
        <p className="mt-1 text-sm text-muted">
          These apply to all clinic bookings. Online rescheduling is not offered; clients can cancel within the cutoff and book a new time.
        </p>
        <div className="mt-5">
          <ActionForm
            key={[
              settings.leadTimeHours,
              settings.advanceWindowDays,
              settings.slotIntervalMinutes,
              settings.cancellationCutoffHours,
              settings.manageLinkExpiryMode,
              settings.manageLinkExpiryDays,
              settings.onlineBookingEnabled,
              settings.enableServiceFirst,
              settings.enablePractitionerFirst,
              settings.defaultBookingJourney,
            ].join("|")}
            action={saveBookingPolicyAction}
            submitLabel="Save booking rules"
            onSuccess={() => router.refresh()}
          >
            {(fieldErrors) => (
              <>
                <div className="grid gap-4 sm:grid-cols-2">
                  <TextField
                    name="leadTimeHours"
                    label="Minimum lead time (hours)"
                    type="number"
                    min={0}
                    max={720}
                    required
                    defaultValue={settings.leadTimeHours}
                    error={fieldErrors.leadTimeHours}
                    hint="How soon before an appointment a client may book."
                  />
                  <TextField
                    name="advanceWindowDays"
                    label="Maximum advance window (days)"
                    type="number"
                    min={1}
                    max={365}
                    required
                    defaultValue={settings.advanceWindowDays}
                    error={fieldErrors.advanceWindowDays}
                    hint="How far ahead the calendar offers appointments."
                  />
                  <div>
                    <label htmlFor="slotIntervalMinutes" className={labelClass}>
                      Time slot interval
                    </label>
                    <select
                      id="slotIntervalMinutes"
                      name="slotIntervalMinutes"
                      defaultValue={String(settings.slotIntervalMinutes)}
                      className={inputClass}
                    >
                      {[15, 30, 60, 90, 120].map((minutes) => (
                        <option key={minutes} value={minutes}>{minutes} minutes</option>
                      ))}
                    </select>
                    {fieldErrors.slotIntervalMinutes ? (
                      <p role="alert" className="mt-1.5 text-sm text-red-700">{fieldErrors.slotIntervalMinutes}</p>
                    ) : (
                      <p className="mt-1.5 text-xs text-muted">Spacing between the appointment times offered online.</p>
                    )}
                  </div>
                  <TextField
                    name="cancellationCutoffHours"
                    label="Cancellation cutoff (hours)"
                    type="number"
                    min={0}
                    max={720}
                    required
                    defaultValue={settings.cancellationCutoffHours}
                    error={fieldErrors.cancellationCutoffHours}
                    hint="Online cancellation closes this many hours before the appointment. Default: 24."
                  />
                  <div>
                    <label htmlFor="manageLinkExpiryMode" className={labelClass}>
                      Client manage-link lifetime
                    </label>
                    <select
                      id="manageLinkExpiryMode"
                      name="manageLinkExpiryMode"
                      value={expiryMode}
                      onChange={(event) => setExpiryMode(event.target.value as ManageLinkExpiryMode)}
                      className={inputClass}
                    >
                      <option value="APPOINTMENT_START">Until appointment starts</option>
                      <option value="APPOINTMENT_END">Until appointment ends</option>
                      <option value="FIXED_DAYS">Fixed number of days after booking</option>
                    </select>
                    {fieldErrors.manageLinkExpiryMode ? (
                      <p role="alert" className="mt-1.5 text-sm text-red-700">{fieldErrors.manageLinkExpiryMode}</p>
                    ) : null}
                  </div>
                  {expiryMode === "FIXED_DAYS" ? (
                    <TextField
                      name="manageLinkExpiryDays"
                      label="Manage-link lifetime (days)"
                      type="number"
                      min={1}
                      max={3650}
                      required
                      defaultValue={settings.manageLinkExpiryDays}
                      error={fieldErrors.manageLinkExpiryDays}
                    />
                  ) : (
                    <input type="hidden" name="manageLinkExpiryDays" value="" />
                  )}
                </div>
                <div className="rounded-xl border border-line p-4">
                  <p className="text-sm font-semibold text-ink">Booking entry points</p>
                  <p className="mt-1 text-xs text-muted">
                    Choose which booking journeys clients can use and which one opens by default.
                  </p>
                  <div className="mt-3 grid gap-3 sm:grid-cols-2">
                    <label className="flex items-center gap-2 text-sm text-ink">
                      <input
                        type="checkbox"
                        name="onlineBookingEnabled"
                        value="true"
                        defaultChecked={settings.onlineBookingEnabled}
                        className="h-4 w-4 accent-olive"
                      />
                      Online booking enabled
                    </label>
                    <label className="flex items-center gap-2 text-sm text-ink">
                      <input
                        type="checkbox"
                        name="enableServiceFirst"
                        value="true"
                        defaultChecked={settings.enableServiceFirst}
                        className="h-4 w-4 accent-olive"
                      />
                      Allow Service First
                    </label>
                    <label className="flex items-center gap-2 text-sm text-ink">
                      <input
                        type="checkbox"
                        name="enablePractitionerFirst"
                        value="true"
                        defaultChecked={settings.enablePractitionerFirst}
                        className="h-4 w-4 accent-olive"
                      />
                      Allow Practitioner First
                    </label>
                    <div>
                      <label htmlFor="defaultBookingJourney" className={labelClass}>Default journey</label>
                      <select
                        id="defaultBookingJourney"
                        name="defaultBookingJourney"
                        defaultValue={settings.defaultBookingJourney}
                        className={inputClass}
                      >
                        <option value="SERVICE_FIRST">Service First</option>
                        <option value="PRACTITIONER_FIRST">Practitioner First</option>
                      </select>
                    </div>
                  </div>
                  {fieldErrors.enableServiceFirst ? (
                    <p role="alert" className="mt-2 text-sm text-red-700">{fieldErrors.enableServiceFirst}</p>
                  ) : null}
                  {fieldErrors.defaultBookingJourney ? (
                    <p role="alert" className="mt-2 text-sm text-red-700">{fieldErrors.defaultBookingJourney}</p>
                  ) : null}
                  {fieldErrors.onlineBookingEnabled ? (
                    <p role="alert" className="mt-2 text-sm text-red-700">{fieldErrors.onlineBookingEnabled}</p>
                  ) : null}
                </div>
                <div className="rounded-xl bg-sage/60 px-4 py-3 text-sm text-ink">
                  Clients can cancel online before the cutoff. To change an appointment time, they cancel and book again.
                </div>
              </>
            )}
          </ActionForm>
        </div>
      </section>
    </div>
  );
}

function TimeField({
  id,
  label,
  name,
  value,
  onChange,
  required = false,
  disabled = false,
}: {
  id: string;
  label: string;
  name: string;
  value: string;
  onChange: (value: string) => void;
  required?: boolean;
  disabled?: boolean;
}) {
  return (
    <div>
      <label htmlFor={id} className={labelClass}>
        {label}
      </label>
      <input
        id={id}
        name={name}
        type="time"
        value={value}
        required={required}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
        className={inputClass}
      />
    </div>
  );
}
