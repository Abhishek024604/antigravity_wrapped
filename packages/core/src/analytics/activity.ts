import type {
  CoveragePeriod,
  DailyActivityPoint,
  HourlyActivityPoint,
  MetricWithProvenance,
  MonthlyActivityPoint,
  NormalizedSession,
  WeekdayActivityPoint
} from "@agy-wrapped/shared";
import { getLocalDateParts } from "../normalize/index.js";
import { makeMetric } from "./provenance.js";

const WEEKDAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export interface ActivityMetrics {
  activeDays: MetricWithProvenance<number>;
  dailyActivity: DailyActivityPoint[];
  monthlyActivity: MonthlyActivityPoint[];
  weekdayActivity: WeekdayActivityPoint[];
  hourlyActivity: MetricWithProvenance<HourlyActivityPoint[]>;
  mostActiveMonth: MetricWithProvenance<MonthlyActivityPoint>;
  mostActiveWeekday: MetricWithProvenance<WeekdayActivityPoint>;
}

export function computeActivityMetrics(
  sessions: NormalizedSession[],
  coveragePeriod: CoveragePeriod
): ActivityMetrics {
  const dailyMap = new Map<string, { sessions: Set<string>; events: number }>();
  const monthlyMap = new Map<string, { label: string; sessions: Set<string>; events: number }>();
  const weekdayMap = new Map<number, { sessions: Set<string>; events: number }>();
  const hourCounts = Array.from({ length: 24 }, (_, hour) => ({
    hour,
    label: `${String(hour).padStart(2, "0")}:00`,
    events: 0
  }));

  for (let w = 0; w < 7; w++) {
    weekdayMap.set(w, { sessions: new Set(), events: 0 });
  }

  let timestampedEventCount = 0;

  for (const session of sessions) {
    let sawEventTimestamp = false;

    for (const ev of session.events) {
      if (!ev.timestamp) continue;
      const local = getLocalDateParts(ev.timestamp, coveragePeriod.timezone);
      if (!local) continue;

      sawEventTimestamp = true;
      timestampedEventCount += 1;

      const dayEntry = dailyMap.get(local.date) ?? { sessions: new Set(), events: 0 };
      dayEntry.sessions.add(session.id);
      dayEntry.events += 1;
      dailyMap.set(local.date, dayEntry);

      const monthEntry = monthlyMap.get(local.month) ?? {
        label: local.monthLabel,
        sessions: new Set(),
        events: 0
      };
      monthEntry.sessions.add(session.id);
      monthEntry.events += 1;
      monthlyMap.set(local.month, monthEntry);

      const wdEntry = weekdayMap.get(local.weekday)!;
      wdEntry.sessions.add(session.id);
      wdEntry.events += 1;

      hourCounts[local.hour]!.events += 1;
    }

    if (!sawEventTimestamp && session.startedAt) {
      const local = getLocalDateParts(session.startedAt, coveragePeriod.timezone);
      if (local) {
        const dayEntry = dailyMap.get(local.date) ?? { sessions: new Set(), events: 0 };
        dayEntry.sessions.add(session.id);
        dayEntry.events += session.events.length || 1;
        dailyMap.set(local.date, dayEntry);

        const monthEntry = monthlyMap.get(local.month) ?? {
          label: local.monthLabel,
          sessions: new Set(),
          events: 0
        };
        monthEntry.sessions.add(session.id);
        monthEntry.events += session.events.length || 1;
        monthlyMap.set(local.month, monthEntry);

        const wdEntry = weekdayMap.get(local.weekday)!;
        wdEntry.sessions.add(session.id);
        wdEntry.events += session.events.length || 1;
      }
    }
  }

  const dailyActivity: DailyActivityPoint[] = [...dailyMap.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([date, info]) => ({
      date,
      sessions: info.sessions.size,
      events: info.events
    }));

  const monthlyActivity: MonthlyActivityPoint[] = [...monthlyMap.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([month, info]) => ({
      month,
      label: info.label,
      sessions: info.sessions.size,
      events: info.events
    }));

  const weekdayActivity: WeekdayActivityPoint[] = [...weekdayMap.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([weekday, info]) => ({
      weekday,
      label: WEEKDAY_LABELS[weekday]!,
      sessions: info.sessions.size,
      events: info.events
    }));

  const activeDaysCount = dailyActivity.length;
  const activeDays = makeMetric(activeDaysCount > 0 ? activeDaysCount : null, {
    status: activeDaysCount > 0 ? "measured" : "unavailable",
    unit: "days",
    sourceFields: ["events.timestamp", "session.startedAt"],
    definition: `Unique calendar days in ${coveragePeriod.timezone} with at least one recorded event.`,
    coveragePeriod
  });

  const topMonth = [...monthlyActivity].sort(
    (a, b) => b.events - a.events || b.sessions - a.sessions
  )[0];
  const mostActiveMonth = makeMetric(topMonth ?? null, {
    status: topMonth ? "derived" : "unavailable",
    unit: "month",
    sourceFields: ["events.timestamp"],
    definition: "Calendar month with the highest total recorded events (tie-break: session count).",
    coveragePeriod
  });

  const nonZeroWeekdays = weekdayActivity.filter((w) => w.events > 0);
  const topWeekday = [...nonZeroWeekdays].sort(
    (a, b) => b.events - a.events || b.sessions - a.sessions
  )[0];
  const mostActiveWeekday = makeMetric(topWeekday ?? null, {
    status: topWeekday ? "derived" : "unavailable",
    unit: "weekday",
    sourceFields: ["events.timestamp"],
    definition: `Day of the week in ${coveragePeriod.timezone} with the highest recorded event count.`,
    coveragePeriod
  });

  // Do not infer working hours from sparse or incomplete records (< 5 timestamped events)
  const hasReliableHours = timestampedEventCount >= 5;
  const hourlyActivity = makeMetric(hasReliableHours ? hourCounts : null, {
    status: hasReliableHours ? "derived" : "unavailable",
    unit: "events/hour",
    sourceFields: ["events.timestamp"],
    definition: `Distribution of recorded events by local hour of day in ${coveragePeriod.timezone}.`,
    coveragePeriod,
    notes: hasReliableHours
      ? undefined
      : "Fewer than 5 timestamped events recorded; time-of-day distribution withheld to avoid misleading inference."
  });

  return {
    activeDays,
    dailyActivity,
    monthlyActivity,
    weekdayActivity,
    hourlyActivity,
    mostActiveMonth,
    mostActiveWeekday
  };
}
