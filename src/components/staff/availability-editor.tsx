"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Plus, Trash2 } from "lucide-react";

import { saveStaffAvailabilityAction } from "@/app/(staff)/staff/actions";
import { inputClass, labelClass } from "@/components/auth/field";
import { useToast } from "@/components/ui/toaster";

const DAYS = [
  { value: 0, label: "Sunday" },
  { value: 1, label: "Monday" },
  { value: 2, label: "Tuesday" },
  { value: 3, label: "Wednesday" },
  { value: 4, label: "Thursday" },
  { value: 5, label: "Friday" },
  { value: 6, label: "Saturday" },
];

type Row = { key: string; dayOfWeek: number; start: string; end: string };

function minuteToTime(minute: number) {
  const hours = Math.floor(minute / 60).toString().padStart(2, "0");
  const minutes = (minute % 60).toString().padStart(2, "0");
  return `${hours}:${minutes}`;
}

export function StaffAvailabilityEditor({
  initial,
}: {
  initial: Array<{ dayOfWeek: number; startMinute: number; endMinute: number }>;
}) {
  const router = useRouter();
  const toast = useToast();
  const [isPending, startTransition] = useTransition();
  const [rows, setRows] = useState<Row[]>(() =>
    initial.length > 0
      ? initial.map((window, index) => ({
          key: `w-${index}`,
          dayOfWeek: window.dayOfWeek,
          start: minuteToTime(window.startMinute),
          end: minuteToTime(window.endMinute),
        }))
      : [{ key: "w-0", dayOfWeek: 1, start: "09:00", end: "17:00" }],
  );
  const [nextKey, setNextKey] = useState(initial.length);

  function update(key: string, patch: Partial<Row>) {
    setRows((current) => current.map((row) => (row.key === key ? { ...row, ...patch } : row)));
  }

  function addRow() {
    setRows((current) => [...current, { key: `w-new-${nextKey}`, dayOfWeek: 1, start: "09:00", end: "17:00" }]);
    setNextKey((value) => value + 1);
  }

  function removeRow(key: string) {
    setRows((current) => current.filter((row) => row.key !== key));
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData();
    for (const row of rows) {
      formData.append("dayOfWeek", String(row.dayOfWeek));
      formData.append("start", row.start);
      formData.append("end", row.end);
    }
    startTransition(async () => {
      const result = await saveStaffAvailabilityAction(formData);
      if (result.status === "success") {
        toast("success", result.message ?? "Availability saved.");
        router.refresh();
      } else {
        toast("error", result.message ?? "Could not save availability.");
      }
    });
  }

  return (
    <form onSubmit={handleSubmit} className="rounded-2xl border border-line bg-white p-5 sm:p-6">
      <h2 className="font-display text-lg font-semibold text-ink">Recurring weekly availability</h2>
      <p className="mt-1 text-sm text-muted">
        Set the hours you are available each week. Clients only see times inside these windows. Leave this empty to
        follow the clinic&rsquo;s default opening hours.
      </p>
      <div className="mt-4 space-y-2">
        {rows.length === 0 ? (
          <p className="rounded-xl border border-line bg-cream px-4 py-3 text-sm text-muted">
            No windows set. You will follow the clinic&rsquo;s default opening hours until you add one.
          </p>
        ) : null}
        {rows.map((row, index) => (
          <div key={row.key} className="grid grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_minmax(0,1fr)_auto] items-end gap-2">
            <div>
              <label htmlFor={`day-${index}`} className={labelClass}>Day</label>
              <select
                id={`day-${index}`}
                value={row.dayOfWeek}
                onChange={(event) => update(row.key, { dayOfWeek: Number(event.target.value) })}
                className={inputClass}
              >
                {DAYS.map((day) => (
                  <option key={day.value} value={day.value}>{day.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor={`start-${index}`} className={labelClass}>Start</label>
              <input
                id={`start-${index}`}
                type="time"
                value={row.start}
                onChange={(event) => update(row.key, { start: event.target.value })}
                className={inputClass}
                required
              />
            </div>
            <div>
              <label htmlFor={`end-${index}`} className={labelClass}>End</label>
              <input
                id={`end-${index}`}
                type="time"
                value={row.end}
                onChange={(event) => update(row.key, { end: event.target.value })}
                className={inputClass}
                required
              />
            </div>
            <button
              type="button"
              onClick={() => removeRow(row.key)}
              aria-label="Remove window"
              className="mb-0.5 rounded-lg p-2 text-muted transition-colors hover:bg-red-50 hover:text-red-700"
            >
              <Trash2 className="h-4 w-4" aria-hidden />
            </button>
          </div>
        ))}
      </div>
      <div className="mt-4 flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
        <button
          type="button"
          onClick={addRow}
          className="inline-flex items-center gap-1.5 rounded-full border border-olive px-3 py-1.5 text-xs font-semibold text-olive transition-colors hover:bg-sage"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden />
          Add window
        </button>
        <button
          type="submit"
          disabled={isPending}
          className="rounded-full bg-olive px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-olive-dark disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isPending ? "Saving…" : "Save availability"}
        </button>
      </div>
    </form>
  );
}
