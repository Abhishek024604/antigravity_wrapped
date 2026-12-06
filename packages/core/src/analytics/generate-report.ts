import type {
  CoveragePeriod,
  NormalizedDataset,
  SourceContribution,
  StoreInspection,
  WrappedReport
} from "@agy-wrapped/shared";
import { normalizeAndFilterDataset } from "../normalize/index.js";
import { computeActivityMetrics } from "./activity.js";
import { computeDeveloperArchetype } from "./archetypes.js";
import { computeStandoutMoments } from "./highlights.js";
import { computeModelMetrics } from "./models.js";
import { computeSessionMetrics } from "./sessions.js";
import { computeStreakMetrics } from "./streaks.js";
import { computeTaskCategoryMetrics } from "./task-categories.js";
import { computeTokenMetrics } from "./token-usage.js";
import { computeWorkspaceMetrics } from "./workspaces.js";

export interface ReportGenerationOptions {
  year?: number;
  from?: string;
  to?: string;
  timezone?: string;
  excludeWorkspaceIds?: string[];
  includeTitles?: boolean;
  isDemo?: boolean;
  inspections?: StoreInspection[];
}

export function resolveDatePeriod(options: ReportGenerationOptions): {
  year?: number;
  from: string;
  to: string;
  timezone: string;
  label: string;
} {
  const timezone =
    options.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";

  if (options.from || options.to) {
    const from = options.from ?? "1970-01-01";
    const to = options.to ?? "2099-12-31";
    return {
      year: options.year,
      from,
      to,
      timezone,
      label: options.from && options.to ? `${from} to ${to}` : `Range (${from} — ${to})`
    };
  }

  const targetYear = options.year ?? new Date().getFullYear();
  return {
    year: targetYear,
    from: `${targetYear}-01-01`,
    to: `${targetYear}-12-31`,
    timezone,
    label: `${targetYear}`
  };
}

export function generateWrappedReport(
  dataset: NormalizedDataset,
  options: ReportGenerationOptions = {}
): WrappedReport {
  const period = resolveDatePeriod(options);
  const coveragePeriod: CoveragePeriod = {
    from: period.from,
    to: period.to,
    timezone: period.timezone
  };

  const normalized = normalizeAndFilterDataset(dataset, {
    fromDate: period.from,
    toDate: period.to,
    timezone: period.timezone,
    excludeWorkspaceIds: options.excludeWorkspaceIds
  });

  const wsAnonMap = new Map<string, string>();
  for (const ws of normalized.availableWorkspaces) {
    wsAnonMap.set(ws.workspaceId, ws.anonymizedLabel);
  }

  const sessionMetrics = computeSessionMetrics(
    normalized.sessions,
    coveragePeriod,
    wsAnonMap,
    options.includeTitles ?? false
  );
  const activityMetrics = computeActivityMetrics(normalized.sessions, coveragePeriod);
  const tokenMetrics = computeTokenMetrics(normalized.sessions, coveragePeriod);
  const modelMetrics = computeModelMetrics(normalized.sessions, coveragePeriod);
  const workspaceMetrics = computeWorkspaceMetrics(
    normalized.sessions,
    coveragePeriod,
    wsAnonMap
  );
  const streakMetrics = computeStreakMetrics(
    activityMetrics.dailyActivity,
    coveragePeriod
  );
  const taskCategoryMetrics = computeTaskCategoryMetrics(
    normalized.sessions,
    coveragePeriod
  );

  const archetypeMetric = computeDeveloperArchetype(
    {
      totalSessions: sessionMetrics.totalSessions.value ?? 0,
      activeDays: activityMetrics.activeDays.value ?? 0,
      longestStreakDays: streakMetrics.longestStreak.value?.days ?? 0,
      distinctWorkspaces: workspaceMetrics.distinctWorkspaces.value ?? 0,
      toolInvocations: sessionMetrics.toolInvocations.value ?? 0,
      hourlyActivity: activityMetrics.hourlyActivity.value,
      categories: taskCategoryMetrics.categories.value,
      workspaces: workspaceMetrics.distribution.value,
      modelDiversity: modelMetrics.modelDiversityCount.value ?? 0,
      modelMeasuredSessions: modelMetrics.modelDiversityCount.provenance.measuredSessions
    },
    coveragePeriod
  );

  const moments = computeStandoutMoments({
    dailyActivity: activityMetrics.dailyActivity,
    monthlyActivity: activityMetrics.monthlyActivity,
    mostActiveWorkspace: workspaceMetrics.mostActiveWorkspace.value,
    totalSessions: sessionMetrics.totalSessions.value ?? 0,
    coveragePeriod
  });

  // Aggregate source contributions from deduplicated sessions + store fingerprints
  const sourceContribMap = new Map<string, SourceContribution>();
  const fingerprintByAdapterSource = new Map<string, string>();
  for (const ins of options.inspections ?? []) {
    fingerprintByAdapterSource.set(
      `${ins.adapterId}:${ins.source}`,
      ins.formatFingerprint
    );
  }

  for (const s of normalized.sessions) {
    const key = `${s.adapterId}:${s.source}`;
    const existing = sourceContribMap.get(key);
    if (existing) {
      existing.sessionsContributed += 1;
    } else {
      sourceContribMap.set(key, {
        source: s.source,
        adapterId: s.adapterId,
        sessionsContributed: 1,
        formatFingerprint:
          fingerprintByAdapterSource.get(key) ??
          (s.adapterId === "synthetic-demo" ? "synthetic-v1" : "transcript-jsonl-v1")
      });
    }
  }

  const earliestDate = activityMetrics.dailyActivity[0]?.date ?? null;
  const latestDate =
    activityMetrics.dailyActivity[activityMetrics.dailyActivity.length - 1]?.date ?? null;
  const activeSpanDays =
    earliestDate && latestDate
      ? Math.round(
          (Date.parse(`${latestDate}T00:00:00Z`) - Date.parse(`${earliestDate}T00:00:00Z`)) /
            86_400_000
        ) + 1
      : 0;

  let unsupportedStoreCount = 0;
  let unsupportedBinarySessionFiles = 0;
  for (const ins of options.inspections ?? []) {
    if (ins.status === "detected-unsupported") {
      unsupportedStoreCount += 1;
      unsupportedBinarySessionFiles += ins.sessionCount;
    }
  }

  return {
    schemaVersion: 1,
    generatedAt: new Date().toISOString(),
    isDemo: options.isDemo ?? false,
    period,
    observedCoverage: {
      earliestDate,
      latestDate,
      activeSpanDays,
      unsupportedStoreCount,
      unsupportedBinarySessionFiles
    },
    sourcesDetected: [...sourceContribMap.values()],
    deduplication: normalized.deduplication,
    warnings: dataset.warnings,
    privacyDefaults: {
      workspaceNamesHiddenInPublicExport: false,
      sessionTitlesHiddenByDefault: !(options.includeTitles ?? false),
      rawContentStored: false
    },
    summary: {
      totalSessions: sessionMetrics.totalSessions,
      activeDays: activityMetrics.activeDays,
      totalSteps: sessionMetrics.totalSteps,
      userPrompts: sessionMetrics.userPrompts,
      modelResponses: sessionMetrics.modelResponses,
      toolInvocations: sessionMetrics.toolInvocations,
      tokens: tokenMetrics
    },
    rhythm: {
      dailyActivity: activityMetrics.dailyActivity,
      monthlyActivity: activityMetrics.monthlyActivity,
      weekdayActivity: activityMetrics.weekdayActivity,
      hourlyActivity: activityMetrics.hourlyActivity,
      mostActiveMonth: activityMetrics.mostActiveMonth,
      mostActiveWeekday: activityMetrics.mostActiveWeekday,
      longestStreak: streakMetrics.longestStreak,
      currentStreak: streakMetrics.currentStreak
    },
    models: modelMetrics,
    workspaces: workspaceMetrics,
    longestSession: {
      byElapsedTime: sessionMetrics.longestByElapsedTime,
      byStepCount: sessionMetrics.longestByStepCount
    },
    taskCategories: taskCategoryMetrics,
    archetype: {
      archetype: archetypeMetric
    },
    standoutMoments: {
      moments
    },
    availableWorkspaces: normalized.availableWorkspaces,
    excludedWorkspaceIds: normalized.excludedWorkspaceIds
  };
}
