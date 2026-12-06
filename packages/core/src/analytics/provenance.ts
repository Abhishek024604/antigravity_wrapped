import type {
  ConfidenceStatus,
  CoveragePeriod,
  MetricWithProvenance
} from "@agy-wrapped/shared";
import { getLocalDateParts } from "../normalize/index.js";

export function makeMetric<T>(
  value: T | null,
  opts: {
    status: ConfidenceStatus;
    unit: string;
    sourceFields: string[];
    definition: string;
    coveragePeriod: CoveragePeriod;
    measuredSessions?: number;
    totalSessions?: number;
    coverageRange?: { from: string; to: string };
    notes?: string;
  }
): MetricWithProvenance<T> {
  return {
    value: opts.status === "unavailable" ? null : value,
    provenance: {
      status: opts.status,
      unit: opts.unit,
      sourceFields: opts.sourceFields,
      definition: opts.definition,
      coveragePeriod: opts.coveragePeriod,
      measuredSessions: opts.measuredSessions,
      totalSessions: opts.totalSessions,
      coverageRange: opts.coverageRange,
      notes: opts.notes
    }
  };
}

export function computeLocalDateSpan(
  utcTimestamps: Array<string | undefined>,
  timezone: string
): { from: string; to: string } | undefined {
  let minDate: string | undefined;
  let maxDate: string | undefined;

  for (const ts of utcTimestamps) {
    if (!ts) continue;
    const local = getLocalDateParts(ts, timezone);
    if (!local) continue;
    if (!minDate || local.date < minDate) minDate = local.date;
    if (!maxDate || local.date > maxDate) maxDate = local.date;
  }

  return minDate && maxDate ? { from: minDate, to: maxDate } : undefined;
}
