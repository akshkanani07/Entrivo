import { DashboardRange } from "./stats-types";

export interface ZonedDateParts {
  year: number;
  month: number; // 1-12
  day: number; // 1-31
  hour: number; // 0-23
  minute: number; // 0-59
  second: number; // 0-59
  weekday: number; // 0 (Sun) - 6 (Sat)
}

const WEEKDAY_MAP: Record<string, number> = {
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
};

/**
 * Validates whether an IANA timezone string is supported by Intl.DateTimeFormat.
 * Falls back to "UTC" if invalid.
 */
export function resolveSafeTimezone(timezone?: string | null): string {
  const candidate = timezone?.trim() || "Asia/Kolkata";
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: candidate });
    return candidate;
  } catch {
    return "UTC";
  }
}

/**
 * Extracts wall-clock date/time parts for a given UTC Date in the target IANA timezone.
 */
export function getZonedParts(date: Date, timeZone: string): ZonedDateParts {
  const safeTz = resolveSafeTimezone(timeZone);
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone: safeTz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    weekday: "short",
    hourCycle: "h23",
  });

  const parts = formatter.formatToParts(date);
  const lookup: Record<string, string> = {};
  for (const p of parts) {
    lookup[p.type] = p.value;
  }

  const rawHour = Number(lookup.hour ?? "0");
  return {
    year: Number(lookup.year ?? "1970"),
    month: Number(lookup.month ?? "1"),
    day: Number(lookup.day ?? "1"),
    hour: rawHour === 24 ? 0 : rawHour,
    minute: Number(lookup.minute ?? "0"),
    second: Number(lookup.second ?? "0"),
    weekday: WEEKDAY_MAP[lookup.weekday ?? "Sun"] ?? 0,
  };
}

/**
 * Converts a wall-clock date/time in the given IANA timezone to a UTC Date.
 */
export function zonedWallClockToUtc(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  second: number,
  ms: number,
  timeZone: string
): Date {
  const safeTz = resolveSafeTimezone(timeZone);
  const utcGuess = Date.UTC(year, month - 1, day, hour, minute, second, ms);
  const guessDate = new Date(utcGuess);
  const parts = getZonedParts(guessDate, safeTz);
  const zonedAsUtc = Date.UTC(
    parts.year,
    parts.month - 1,
    parts.day,
    parts.hour,
    parts.minute,
    parts.second,
    ms
  );
  const offsetMs = zonedAsUtc - utcGuess;
  return new Date(utcGuess - offsetMs);
}

/**
 * Returns the UTC start (00:00:00.000) and end (23:59:59.999) for the calendar day
 * containing `date` in `timeZone`.
 */
export function getZonedDayBounds(date: Date, timeZone: string): { start: Date; end: Date; dateKey: string } {
  const parts = getZonedParts(date, timeZone);
  const start = zonedWallClockToUtc(parts.year, parts.month, parts.day, 0, 0, 0, 0, timeZone);
  const end = zonedWallClockToUtc(parts.year, parts.month, parts.day, 23, 59, 59, 999, timeZone);
  const dateKey = `${String(parts.year).padStart(4, "0")}-${String(parts.month).padStart(2, "0")}-${String(parts.day).padStart(2, "0")}`;
  return { start, end, dateKey };
}

/**
 * Shifts a YYYY-MM-DD calendar date by `deltaDays` days and returns its zoned bounds.
 */
export function getShiftedZonedDayBounds(
  baseParts: Pick<ZonedDateParts, "year" | "month" | "day">,
  deltaDays: number,
  timeZone: string
): { start: Date; end: Date; dateKey: string; weekday: number; month: number; day: number } {
  const shiftedUtc = new Date(Date.UTC(baseParts.year, baseParts.month - 1, baseParts.day + deltaDays, 12, 0, 0));
  const y = shiftedUtc.getUTCFullYear();
  const m = shiftedUtc.getUTCMonth() + 1;
  const d = shiftedUtc.getUTCDate();
  const start = zonedWallClockToUtc(y, m, d, 0, 0, 0, 0, timeZone);
  const end = zonedWallClockToUtc(y, m, d, 23, 59, 59, 999, timeZone);
  const dateKey = `${String(y).padStart(4, "0")}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
  return { start, end, dateKey, weekday: shiftedUtc.getUTCDay(), month: m, day: d };
}

export interface RangeBoundsResult {
  todayStart: Date;
  todayEnd: Date;
  periodStart: Date;
  periodEnd: Date;
  prevStart: Date;
  prevEnd: Date;
  numDays: number;
  days: Array<{
    start: Date;
    end: Date;
    dateKey: string;
    label: string;
  }>;
}

const DAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/**
 * Computes timezone-accurate range boundaries, previous comparison period, and daily buckets.
 */
export function getRangeBounds(
  range: DashboardRange,
  timeZone: string,
  now: Date = new Date(),
  startDateParam?: string,
  endDateParam?: string
): RangeBoundsResult {
  const safeTz = resolveSafeTimezone(timeZone);
  const nowParts = getZonedParts(now, safeTz);
  const todayBounds = getZonedDayBounds(now, safeTz);

  let numDays = 7;
  let endAnchorParts = { year: nowParts.year, month: nowParts.month, day: nowParts.day };

  if (range === "today") {
    numDays = 1;
  } else if (range === "30d") {
    numDays = 30;
  } else if (range === "custom" && startDateParam && endDateParam) {
    const [sy, sm, sd] = startDateParam.split("-").map(Number);
    const [ey, em, ed] = endDateParam.split("-").map(Number);
    const sUtc = Date.UTC(sy, sm - 1, sd);
    const eUtc = Date.UTC(ey, em - 1, ed);
    numDays = Math.max(1, Math.min(60, Math.round((eUtc - sUtc) / (24 * 60 * 60 * 1000)) + 1));
    endAnchorParts = { year: ey, month: em, day: ed };
  }

  const days: RangeBoundsResult["days"] = [];
  for (let i = numDays - 1; i >= 0; i--) {
    const dayBounds = getShiftedZonedDayBounds(endAnchorParts, -i, safeTz);
    const isToday = dayBounds.dateKey === todayBounds.dateKey;
    const label =
      numDays <= 7
        ? isToday
          ? "Today"
          : DAY_LABELS[dayBounds.weekday]
        : `${dayBounds.month}/${dayBounds.day}`;
    days.push({
      start: dayBounds.start,
      end: dayBounds.end,
      dateKey: dayBounds.dateKey,
      label,
    });
  }

  const periodStart = days[0].start;
  const periodEnd = range === "custom" ? days[days.length - 1].end : now;

  // Previous period of equal length in organization's timezone
  let prevStart: Date;
  let prevEnd: Date;
  if (range === "today") {
    // Compare same elapsed window yesterday (00:00 -> same time yesterday)
    const elapsedMs = Math.max(0, periodEnd.getTime() - periodStart.getTime());
    const yesterday = getShiftedZonedDayBounds(nowParts, -1, safeTz);
    prevStart = yesterday.start;
    prevEnd = new Date(Math.min(yesterday.end.getTime(), yesterday.start.getTime() + elapsedMs));
  } else {
    const prevEndDay = getShiftedZonedDayBounds(endAnchorParts, -numDays, safeTz);
    const prevStartDay = getShiftedZonedDayBounds(endAnchorParts, -(numDays * 2 - 1), safeTz);
    prevStart = prevStartDay.start;
    prevEnd = prevEndDay.end;
  }

  return {
    todayStart: todayBounds.start,
    todayEnd: todayBounds.end,
    periodStart,
    periodEnd,
    prevStart,
    prevEnd,
    numDays,
    days,
  };
}
