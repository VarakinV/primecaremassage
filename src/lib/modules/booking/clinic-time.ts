const formatters = new Map<string, Intl.DateTimeFormat>();

// Alberta adopted permanent Alberta Time (ABT, UTC-6) on 2026-11-01, keeping
// what used to be Mountain Daylight Time year-round. Some Node/ICU builds
// (e.g. tzdata 2025b) still apply the old fall-back to MST (UTC-7) after that
// date, which would make every appointment one hour late in Google Calendar.
// We therefore pin Alberta zones to a fixed UTC-6 zone from that date on,
// independent of the runtime's tzdata version.
const ALBERTA_ZONES = new Set(["America/Edmonton", "Canada/Mountain"]);
const ALBERTA_FIXED_ZONE = "Etc/GMT+6"; // IANA fixed UTC-6 (POSIX sign is inverted)
const ALBERTA_TIME_START_DATE = "2026-11-01";
const ALBERTA_TIME_START_INSTANT = Date.UTC(2026, 10, 1, 8, 0, 0); // 02:00 MDT

function effectiveTimeZoneForDate(timeZone: string, date: string) {
  if (ALBERTA_ZONES.has(timeZone) && date >= ALBERTA_TIME_START_DATE) return ALBERTA_FIXED_ZONE;
  return timeZone;
}

function effectiveTimeZoneForInstant(timeZone: string, instant: Date) {
  if (ALBERTA_ZONES.has(timeZone) && instant.getTime() >= ALBERTA_TIME_START_INSTANT) return ALBERTA_FIXED_ZONE;
  return timeZone;
}

function formatter(timeZone: string) {
  let value = formatters.get(timeZone);
  if (!value) {
    value = new Intl.DateTimeFormat("en-US-u-ca-iso8601", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23",
    });
    formatters.set(timeZone, value);
  }
  return value;
}

function parseDateOnly(value: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (new Date(Date.UTC(year, month - 1, day)).toISOString().slice(0, 10) !== value) return null;
  return { year, month, day };
}

function dateOnlyAfter(value: string, days: number) {
  const parsed = parseDateOnly(value);
  if (!parsed) throw new Error("Invalid clinic-local date");
  return new Date(Date.UTC(parsed.year, parsed.month - 1, parsed.day + days)).toISOString().slice(0, 10);
}

function partsAt(instant: Date, timeZone: string) {
  const parts = formatter(effectiveTimeZoneForInstant(timeZone, instant)).formatToParts(instant);
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return {
    year: Number(values.year),
    month: Number(values.month),
    day: Number(values.day),
    hour: Number(values.hour),
    minute: Number(values.minute),
    second: Number(values.second),
  };
}

export function clinicWeekday(date: string) {
  const parsed = parseDateOnly(date);
  if (!parsed) throw new Error("Invalid clinic-local date");
  return new Date(Date.UTC(parsed.year, parsed.month - 1, parsed.day)).getUTCDay();
}

export function clinicLocalParts(instant: Date, timeZone: string) {
  const parts = partsAt(instant, timeZone);
  return {
    date: `${parts.year.toString().padStart(4, "0")}-${parts.month.toString().padStart(2, "0")}-${parts.day.toString().padStart(2, "0")}`,
    minuteOfDay: parts.hour * 60 + parts.minute,
    second: parts.second,
  };
}

export function localDateTimeToUtc(date: string, minuteOfDay: number, timeZone: string): Date | null {
  if (!Number.isInteger(minuteOfDay)) return null;
  const zone = effectiveTimeZoneForDate(timeZone, date);
  const dayOffset = Math.floor(minuteOfDay / 1440);
  const minute = minuteOfDay - dayOffset * 1440;
  const normalizedDate = parseDateOnly(dateOnlyAfter(date, dayOffset));
  if (!normalizedDate || minute < 0 || minute >= 1440) return null;

  const hour = Math.floor(minute / 60);
  const minutePart = minute % 60;
  const targetWallAsUtc = Date.UTC(
    normalizedDate.year,
    normalizedDate.month - 1,
    normalizedDate.day,
    hour,
    minutePart,
    0,
  );
  let candidate = targetWallAsUtc;

  for (let attempt = 0; attempt < 6; attempt += 1) {
    const rendered = partsAt(new Date(candidate), zone);
    const renderedWallAsUtc = Date.UTC(
      rendered.year,
      rendered.month - 1,
      rendered.day,
      rendered.hour,
      rendered.minute,
      0,
    );
    const difference = targetWallAsUtc - renderedWallAsUtc;
    if (difference === 0) return new Date(candidate);
    candidate += difference;
  }

  return null;
}

export function dateOnlyFromDatabase(value: Date | string) {
  return typeof value === "string" ? value.slice(0, 10) : value.toISOString().slice(0, 10);
}

export function dateOnlyAfterDay(value: string, days: number) {
  return dateOnlyAfter(value, days);
}

export function formatInTimeZone(value: Date, timeZone: string, options: Intl.DateTimeFormatOptions) {
  return new Intl.DateTimeFormat("en-CA", {
    ...options,
    timeZone: effectiveTimeZoneForInstant(timeZone, value),
  }).format(value);
}

export function formatInstantInTimeZone(value: Date, timeZone: string) {
  return formatInTimeZone(value, timeZone, { dateStyle: "medium", timeStyle: "short" });
}

export function formatTimeInTimeZone(value: Date, timeZone: string) {
  return formatInTimeZone(value, timeZone, { hour: "numeric", minute: "2-digit" });
}

export function formatDateInTimeZone(value: Date, timeZone: string, options: Intl.DateTimeFormatOptions = {}) {
  return formatInTimeZone(value, timeZone, options);
}
