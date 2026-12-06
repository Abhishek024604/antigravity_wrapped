import type {
  CoveragePeriod,
  DailyActivityPoint,
  MetricWithProvenance,
  StreakInfo
} from "@agy-wrapped/shared";
import { makeMetric } from "./provenance.js";

export interface StreakMetrics {
  longestStreak: MetricWithProvenance<StreakInfo>;
  currentStreak: MetricWithProvenance<StreakInfo>;
}

function parseYmdUtcDayNumber(ymd: string): number {
  const [y, m, d] = ymd.split("-").map((n) => Number.parseInt(n, 10));
  return Math.floor(Date.UTC(y!, m! - 1, d!) / 86_400_000);
}

export function computeStreakMetrics(
  dailyActivity: DailyActivityPoint[],
  coveragePeriod: CoveragePeriod
): StreakMetrics {
  const definition = `Consecutive calendar days in ${coveragePeriod.timezone} with at least one qualifying recorded event.`;

  if (dailyActivity.length === 0) {
    return {
      longestStreak: makeMetric<StreakInfo>(null, {
        status: "unavailable",
        unit: "days",
        sourceFields: ["dailyActivity"],
        definition,
        coveragePeriod
      }),
      currentStreak: makeMetric<StreakInfo>(null, {
        status: "unavailable",
        unit: "days",
        sourceFields: ["dailyActivity"],
        definition,
        coveragePeriod
      })
    };
  }

  const dates = dailyActivity
    .filter((d) => d.events > 0)
    .map((d) => d.date)
    .sort();

  if (dates.length === 0) {
    return {
      longestStreak: makeMetric<StreakInfo>(null, {
        status: "unavailable",
        unit: "days",
        sourceFields: ["dailyActivity"],
        definition,
        coveragePeriod
      }),
      currentStreak: makeMetric<StreakInfo>(null, {
        status: "unavailable",
        unit: "days",
        sourceFields: ["dailyActivity"],
        definition,
        coveragePeriod
      })
    };
  }

  let best: StreakInfo = { days: 1, startDate: dates[0]!, endDate: dates[0]! };
  let curStart = dates[0]!;
  let curLen = 1;

  for (let i = 1; i < dates.length; i++) {
    const prevDay = parseYmdUtcDayNumber(dates[i - 1]!);
    const nextDay = parseYmdUtcDayNumber(dates[i]!);
    if (nextDay - prevDay === 1) {
      curLen += 1;
    } else {
      curStart = dates[i]!;
      curLen = 1;
    }

    if (curLen > best.days) {
      best = {
        days: curLen,
        startDate: curStart,
        endDate: dates[i]!
      };
    }
  }

  const latestStreak: StreakInfo = {
    days: curLen,
    startDate: curStart,
    endDate: dates[dates.length - 1]!
  };

  return {
    longestStreak: makeMetric(best, {
      status: "derived",
      unit: "days",
      sourceFields: ["events.timestamp"],
      definition,
      coveragePeriod
    }),
    currentStreak: makeMetric(latestStreak, {
      status: "derived",
      unit: "days",
      sourceFields: ["events.timestamp"],
      definition: `${definition} Computed up to the latest active day in the selected period.`,
      coveragePeriod
    })
  };
}
