"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";

export type AdminCalendarBooking = {
  id: string;
  localDate: string;
  startMinute: number;
  endMinute: number;
  timeLabel: string;
  clientName: string;
  serviceName: string;
  staffName: string;
  status: string;
};

type View = "month" | "week" | "day";
type Positioned = { event: AdminCalendarBooking; top: number; height: number; left: number; width: number };

const HOUR_HEIGHT = 56;
const VIEWS: Array<{ value: View; label: string }> = [
  { value: "month", label: "Month" },
  { value: "week", label: "Week" },
  { value: "day", label: "Day" },
];

function pad(value: number) {
  return String(value).padStart(2, "0");
}
function parseDate(date: string) {
  const [year, month, day] = date.split("-").map(Number);
  return { year, month, day };
}
function isoDate(year: number, month: number, day: number) {
  return new Date(Date.UTC(year, month - 1, day)).toISOString().slice(0, 10);
}
function addDays(date: string, days: number) {
  const { year, month, day } = parseDate(date);
  return isoDate(year, month, day + days);
}
function addMonths(date: string, months: number) {
  const { year, month } = parseDate(date);
  return isoDate(year, month + months, 1);
}
function weekday(date: string) {
  const { year, month, day } = parseDate(date);
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay();
}
function startOfWeek(date: string) {
  return addDays(date, -((weekday(date) + 6) % 7));
}
function formatDate(date: string, options: Intl.DateTimeFormatOptions) {
  return new Intl.DateTimeFormat("en-CA", { ...options, timeZone: "UTC" }).format(
    new Date(`${date}T12:00:00Z`),
  );
}
function minuteLabel(minute: number) {
  const hour = Math.floor(minute / 60) % 24;
  const suffix = hour >= 12 ? "PM" : "AM";
  const display = hour % 12 === 0 ? 12 : hour % 12;
  const rest = minute % 60;
  return `${display}${rest ? `:${pad(rest)}` : ""} ${suffix}`;
}

function statusStyles(status: string) {
  switch (status) {
    case "CONFIRMED":
      return { border: "border-l-blue-500", chip: "bg-blue-50 text-blue-950", dot: "bg-blue-500", label: "Confirmed" };
    case "COMPLETED":
      return { border: "border-l-green-600", chip: "bg-green-50 text-green-950", dot: "bg-green-600", label: "Completed" };
    case "CANCELLED":
      return { border: "border-l-orange-500", chip: "bg-orange-50 text-orange-950", dot: "bg-orange-500", label: "Cancelled" };
    case "NO_SHOW":
      return { border: "border-l-red-500", chip: "bg-red-50 text-red-950", dot: "bg-red-500", label: "No-show" };
    default:
      return { border: "border-l-slate-400", chip: "bg-slate-50 text-slate-900", dot: "bg-slate-400", label: "Pending" };
  }
}

function layoutEvents(events: AdminCalendarBooking[], gridStart: number, gridEnd: number): Positioned[] {
  const within = events.filter((event) => event.endMinute > gridStart && event.startMinute < gridEnd);
  const sorted = [...within].sort(
    (left, right) => left.startMinute - right.startMinute || right.endMinute - left.endMinute,
  );

  const clusters: AdminCalendarBooking[][] = [];
  let current: AdminCalendarBooking[] = [];
  let clusterEnd = -1;
  for (const event of sorted) {
    if (current.length === 0) {
      current = [event];
      clusterEnd = event.endMinute;
    } else if (event.startMinute < clusterEnd) {
      current.push(event);
      clusterEnd = Math.max(clusterEnd, event.endMinute);
    } else {
      clusters.push(current);
      current = [event];
      clusterEnd = event.endMinute;
    }
  }
  if (current.length > 0) clusters.push(current);

  const positioned: Positioned[] = [];
  for (const cluster of clusters) {
    const laneEnds: number[] = [];
    const laneById = new Map<string, number>();
    for (const event of cluster) {
      let lane = laneEnds.findIndex((end) => end <= event.startMinute);
      if (lane === -1) {
        lane = laneEnds.length;
        laneEnds.push(event.endMinute);
      } else {
        laneEnds[lane] = event.endMinute;
      }
      laneById.set(event.id, lane);
    }
    const laneCount = Math.max(1, laneEnds.length);
    for (const event of cluster) {
      const lane = laneById.get(event.id) ?? 0;
      const start = Math.max(event.startMinute, gridStart);
      const end = Math.min(event.endMinute, gridEnd);
      positioned.push({
        event,
        top: ((start - gridStart) / 60) * HOUR_HEIGHT,
        height: Math.max(24, ((end - start) / 60) * HOUR_HEIGHT),
        left: (lane / laneCount) * 100,
        width: (1 / laneCount) * 100,
      });
    }
  }
  return positioned;
}

function EventBlock({ positioned }: { positioned: Positioned }) {
  const styles = statusStyles(positioned.event.status);
  return (
    <Link
      href={`/admin/bookings/${positioned.event.id}`}
      title={`${positioned.event.timeLabel} · ${positioned.event.clientName} · ${positioned.event.serviceName} (${styles.label})`}
      aria-label={`${positioned.event.timeLabel}, ${positioned.event.clientName}, ${positioned.event.serviceName}, ${styles.label}`}
      className={`absolute overflow-hidden rounded-md border-l-4 px-1.5 py-1 text-[11px] leading-tight shadow-sm transition-shadow hover:shadow-md ${styles.border} ${styles.chip}`}
      style={{
        top: positioned.top,
        height: positioned.height,
        left: `calc(${positioned.left}% + 2px)`,
        width: `calc(${positioned.width}% - 4px)`,
      }}
    >
      <span className="block font-semibold">{positioned.event.timeLabel}</span>
      <span className="block truncate">{positioned.event.clientName}</span>
      <span className="block truncate opacity-75">{positioned.event.serviceName}</span>
    </Link>
  );
}

function MonthChip({ booking }: { booking: AdminCalendarBooking }) {
  const styles = statusStyles(booking.status);
  return (
    <Link
      href={`/admin/bookings/${booking.id}`}
      title={`${booking.timeLabel} · ${booking.clientName} · ${booking.serviceName} (${styles.label})`}
      className={`block truncate rounded border-l-4 px-1.5 py-0.5 text-[11px] font-medium ${styles.border} ${styles.chip}`}
    >
      <span className="font-semibold">{booking.timeLabel}</span> {booking.clientName}
    </Link>
  );
}

export function AdminBookingCalendar({
  bookings,
  today,
  dayStartMinute,
  dayEndMinute,
}: {
  bookings: AdminCalendarBooking[];
  today: string;
  dayStartMinute: number;
  dayEndMinute: number;
}) {
  const [view, setView] = useState<View>("week");
  const [anchor, setAnchor] = useState(today);

  const byDate = useMemo(() => {
    const map = new Map<string, AdminCalendarBooking[]>();
    for (const booking of bookings) {
      const list = map.get(booking.localDate) ?? [];
      list.push(booking);
      map.set(booking.localDate, list);
    }
    for (const list of map.values()) {
      list.sort((left, right) => left.startMinute - right.startMinute || left.endMinute - right.endMinute);
    }
    return map;
  }, [bookings]);

  const gridStart = Math.floor(dayStartMinute / 60) * 60;
  const gridEnd = Math.max(gridStart + 60, Math.ceil(dayEndMinute / 60) * 60);

  function shift(delta: number) {
    if (view === "month") setAnchor(addMonths(anchor, delta));
    else if (view === "week") setAnchor(addDays(anchor, delta * 7));
    else setAnchor(addDays(anchor, delta));
  }

  const title =
    view === "month"
      ? formatDate(`${anchor.slice(0, 7)}-01`, { month: "long", year: "numeric" })
      : view === "week"
        ? (() => {
            const start = startOfWeek(anchor);
            const end = addDays(start, 6);
            return `${formatDate(start, { month: "short", day: "numeric" })} – ${formatDate(end, {
              month: "short",
              day: "numeric",
              year: "numeric",
            })}`;
          })()
        : formatDate(anchor, { weekday: "long", month: "long", day: "numeric", year: "numeric" });

  return (
    <section className="rounded-2xl border border-line bg-white p-4 sm:p-5">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h2 className="font-display text-lg font-semibold text-ink">{title}</h2>
          <p className="mt-0.5 text-xs text-muted">All appointments in clinic time.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-full border border-line bg-white p-1" role="group" aria-label="Calendar view">
            {VIEWS.map((option) => (
              <button
                key={option.value}
                type="button"
                onClick={() => setView(option.value)}
                aria-pressed={view === option.value}
                className={`rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
                  view === option.value ? "bg-olive text-white" : "text-muted hover:bg-cream"
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => shift(-1)}
              aria-label={`Previous ${view}`}
              className="rounded-lg border border-line p-2 text-muted transition-colors hover:bg-cream"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden />
            </button>
            <button
              type="button"
              onClick={() => setAnchor(today)}
              className="rounded-lg border border-line px-3 py-2 text-xs font-semibold text-ink transition-colors hover:bg-cream"
            >
              Today
            </button>
            <button
              type="button"
              onClick={() => shift(1)}
              aria-label={`Next ${view}`}
              className="rounded-lg border border-line p-2 text-muted transition-colors hover:bg-cream"
            >
              <ChevronRight className="h-4 w-4" aria-hidden />
            </button>
          </div>
          <Link
            href="/admin/bookings?new=1"
            className="inline-flex items-center gap-1.5 rounded-full bg-olive px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-olive-dark"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden />
            New Booking
          </Link>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-4 border-y border-line py-2 text-xs text-muted">
        {["CONFIRMED", "COMPLETED", "CANCELLED", "NO_SHOW"].map((status) => {
          const styles = statusStyles(status);
          return (
            <span key={status} className="inline-flex items-center gap-1.5">
              <span className={`h-2 w-2 rounded-full ${styles.dot}`} aria-hidden />
              {styles.label}
            </span>
          );
        })}
      </div>

      <div className="mt-4">
        {view === "month" ? (
          <MonthView anchor={anchor} today={today} byDate={byDate} onOpenDay={(date) => { setAnchor(date); setView("day"); }} />
        ) : (
          <TimeGrid
            days={view === "week" ? Array.from({ length: 7 }, (_, index) => addDays(startOfWeek(anchor), index)) : [anchor]}
            today={today}
            byDate={byDate}
            gridStart={gridStart}
            gridEnd={gridEnd}
            compact={view === "week"}
          />
        )}
      </div>
    </section>
  );
}

function MonthView({
  anchor,
  today,
  byDate,
  onOpenDay,
}: {
  anchor: string;
  today: string;
  byDate: Map<string, AdminCalendarBooking[]>;
  onOpenDay: (date: string) => void;
}) {
  const { year, month } = parseDate(anchor);
  const monthStart = isoDate(year, month, 1);
  const offset = (weekday(monthStart) + 6) % 7;
  const cells = Array.from({ length: 42 }, (_, index) => addDays(monthStart, index - offset));
  const monthPrefix = monthStart.slice(0, 7);

  return (
    <div className="overflow-x-auto">
      <div className="min-w-[720px]">
        <div className="grid grid-cols-7 border-l border-t border-line">
          {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((label) => (
            <div key={label} className="border-r border-b border-line bg-cream px-2 py-2 text-center text-[11px] font-semibold uppercase tracking-wide text-muted">
              {label}
            </div>
          ))}
          {cells.map((date) => {
            const events = byDate.get(date) ?? [];
            const inMonth = date.startsWith(monthPrefix);
            const isToday = date === today;
            const dayNumber = parseDate(date).day;
            return (
              <div
                key={date}
                className={`min-h-24 border-r border-b border-line p-1.5 ${inMonth ? "bg-white" : "bg-stone-50/60"} ${isToday ? "ring-1 ring-inset ring-olive/50" : ""}`}
              >
                <div className="flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => onOpenDay(date)}
                    className={`flex h-6 min-w-6 items-center justify-center rounded-full px-1 text-xs font-semibold transition-colors ${
                      isToday ? "bg-olive text-white" : inMonth ? "text-ink hover:bg-cream" : "text-stone-400 hover:bg-cream"
                    }`}
                    aria-label={`Open ${formatDate(date, { weekday: "long", month: "long", day: "numeric" })}`}
                  >
                    {dayNumber}
                  </button>
                  {events.length > 0 ? <span className="text-[10px] text-muted">{events.length}</span> : null}
                </div>
                <div className="mt-1 space-y-1">
                  {events.slice(0, 3).map((booking) => (
                    <MonthChip key={booking.id} booking={booking} />
                  ))}
                  {events.length > 3 ? (
                    <button
                      type="button"
                      onClick={() => onOpenDay(date)}
                      className="text-[11px] font-medium text-olive underline-offset-2 hover:underline"
                    >
                      +{events.length - 3} more
                    </button>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function TimeGrid({
  days,
  today,
  byDate,
  gridStart,
  gridEnd,
  compact,
}: {
  days: string[];
  today: string;
  byDate: Map<string, AdminCalendarBooking[]>;
  gridStart: number;
  gridEnd: number;
  compact: boolean;
}) {
  const hourMarks = Array.from({ length: (gridEnd - gridStart) / 60 + 1 }, (_, index) => gridStart + index * 60);
  const gridHeight = ((gridEnd - gridStart) / 60) * HOUR_HEIGHT;

  return (
    <div className="overflow-x-auto">
      <div className={compact ? "min-w-[860px]" : "min-w-0"}>
        <div className="flex">
          <div className="w-14 shrink-0" />
          <div className="grid flex-1" style={{ gridTemplateColumns: `repeat(${days.length}, minmax(0, 1fr))` }}>
            {days.map((date) => {
              const isToday = date === today;
              return (
                <div
                  key={date}
                  className={`border-l border-line px-1.5 py-2 text-center ${isToday ? "bg-sage/40" : ""}`}
                >
                  <p className="text-[11px] uppercase tracking-wide text-muted">{formatDate(date, { weekday: "short" })}</p>
                  <p className={`text-sm font-semibold ${isToday ? "text-olive" : "text-ink"}`}>
                    {formatDate(date, { month: "short", day: "numeric" })}
                  </p>
                </div>
              );
            })}
          </div>
        </div>

        <div className="flex">
          <div className="w-14 shrink-0" aria-hidden>
            {hourMarks.slice(0, -1).map((minute, index) => (
              <div key={minute} className="relative text-right text-[11px] text-muted" style={{ height: HOUR_HEIGHT }}>
                <span className={`absolute right-2 ${index === 0 ? "top-0" : "-top-2"}`}>{minuteLabel(minute)}</span>
              </div>
            ))}
          </div>
          <div className="grid flex-1" style={{ gridTemplateColumns: `repeat(${days.length}, minmax(0, 1fr))` }}>
            {days.map((date) => {
              const positioned = layoutEvents(byDate.get(date) ?? [], gridStart, gridEnd);
              return (
                <div key={date} className="relative border-l border-line" style={{ height: gridHeight }}>
                  <div aria-hidden>
                    {hourMarks.slice(0, -1).map((minute) => (
                      <div key={minute} className="border-t border-line/70" style={{ height: HOUR_HEIGHT }} />
                    ))}
                  </div>
                  {positioned.map((item) => (
                    <EventBlock key={item.event.id} positioned={item} />
                  ))}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
