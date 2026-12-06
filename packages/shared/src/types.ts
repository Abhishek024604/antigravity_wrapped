export type AntigravitySource = "hub" | "ide" | "cli" | "unknown";

export type ConfidenceStatus = "measured" | "derived" | "estimated" | "unavailable";

export interface CoveragePeriod {
  from: string;
  to: string;
  timezone: string;
}

export interface MetricProvenance {
  status: ConfidenceStatus;
  unit: string;
  sourceFields: string[];
  definition: string;
  coveragePeriod: CoveragePeriod;
  measuredSessions?: number;
  totalSessions?: number;
  coverageRange?: {
    from: string;
    to: string;
  };
  notes?: string;
}

export interface MetricWithProvenance<T> {
  value: T | null;
  provenance: MetricProvenance;
}

export type TaskCategoryId =
  | "coding"
  | "debugging"
  | "refactoring"
  | "testing"
  | "research"
  | "documentation"
  | "other";

export interface SessionSignals {
  toolCallCounts: Record<string, number>;
  categoryMatches: Record<Exclude<TaskCategoryId, "other">, number>;
}

export interface NormalizedEvent {
  id: string;
  sessionId: string;
  stepIndex?: number;
  timestamp?: string;
  role?: "user" | "assistant" | "tool" | "system" | "unknown";
  model?: string;
  eventType?: string;
  promptTokens?: number;
  outputTokens?: number;
  cachedTokens?: number;
  reasoningTokens?: number;
  toolNames?: string[];
}

export interface NormalizedSession {
  id: string;
  source: AntigravitySource;
  adapterId: string;
  startedAt?: string;
  endedAt?: string;
  workspaceId?: string;
  workspaceLabel?: string;
  title?: string;
  events: NormalizedEvent[];
  signals?: SessionSignals;
}

export interface NormalizedDataset {
  schemaVersion: number;
  generatedAt: string;
  dateRange: {
    from?: string;
    to?: string;
  };
  sessions: NormalizedSession[];
  warnings: string[];
}

export interface DeduplicationSummary {
  rawSessions: number;
  uniqueSessions: number;
  duplicatesCollapsed: number;
  rule: string;
  overlappingSessionIdsCount: number;
}

export type StoreStatus =
  | "supported"
  | "detected-unsupported"
  | "detected-empty"
  | "inaccessible"
  | "missing";

export interface StoreInspection {
  adapterId: string;
  source: AntigravitySource;
  storeName: string;
  formatFingerprint: string;
  status: StoreStatus;
  sessionCount: number;
  earliestAt?: string;
  latestAt?: string;
  warnings: string[];
  details?: Record<string, string | number | boolean>;
}

export interface DailyActivityPoint {
  date: string;
  sessions: number;
  events: number;
}

export interface MonthlyActivityPoint {
  month: string;
  label: string;
  sessions: number;
  events: number;
}

export interface WeekdayActivityPoint {
  weekday: number;
  label: string;
  sessions: number;
  events: number;
}

export interface HourlyActivityPoint {
  hour: number;
  label: string;
  events: number;
}

export interface StreakInfo {
  days: number;
  startDate: string;
  endDate: string;
}

export interface ModelRequestShare {
  model: string;
  displayName: string;
  requests: number;
  sharePercent: number;
}

export interface ModelTokenShare {
  model: string;
  displayName: string;
  inputTokens: number;
  outputTokens: number;
  cachedTokens: number;
  reasoningTokens: number;
  totalTokens: number;
  sharePercent: number;
}

export interface WorkspaceActivityItem {
  workspaceId: string;
  label: string;
  anonymizedLabel: string;
  sessions: number;
  events: number;
  sharePercent: number;
}

export interface LongestSessionInfo {
  sessionId: string;
  anonymizedTitle: string;
  title?: string;
  source: AntigravitySource;
  workspaceId?: string;
  workspaceLabel?: string;
  workspaceAnonymizedLabel?: string;
  startedAt?: string;
  endedAt?: string;
  elapsedMs?: number;
  steps: number;
}

export interface TaskCategoryShare {
  id: TaskCategoryId;
  label: string;
  sessions: number;
  sharePercent: number;
  ruleSummary: string;
}

export interface DeveloperArchetype {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  signals: Array<{ label: string; value: string }>;
  accentColor: string;
}

export interface StandoutMoment {
  id: string;
  kind: "peak_day" | "peak_month" | "peak_session_day" | "activity_shift" | "top_workspace";
  title: string;
  headlineValue: string;
  detail: string;
  provenance: MetricProvenance;
}

export interface SourceContribution {
  source: AntigravitySource;
  adapterId: string;
  sessionsContributed: number;
  formatFingerprint: string;
}

export interface ObservedCoverage {
  earliestDate: string | null;
  latestDate: string | null;
  activeSpanDays: number;
  unsupportedStoreCount: number;
  unsupportedBinarySessionFiles: number;
}

export interface WrappedReport {
  schemaVersion: number;
  generatedAt: string;
  isDemo: boolean;
  period: {
    year?: number;
    from: string;
    to: string;
    timezone: string;
    label: string;
  };
  observedCoverage: ObservedCoverage;
  sourcesDetected: SourceContribution[];
  deduplication: DeduplicationSummary;
  warnings: string[];
  privacyDefaults: {
    workspaceNamesHiddenInPublicExport: boolean;
    sessionTitlesHiddenByDefault: boolean;
    rawContentStored: false;
  };
  summary: {
    totalSessions: MetricWithProvenance<number>;
    activeDays: MetricWithProvenance<number>;
    totalSteps: MetricWithProvenance<number>;
    userPrompts: MetricWithProvenance<number>;
    modelResponses: MetricWithProvenance<number>;
    toolInvocations: MetricWithProvenance<number>;
    tokens: {
      inputTokens: MetricWithProvenance<number>;
      outputTokens: MetricWithProvenance<number>;
      cachedTokens: MetricWithProvenance<number>;
      reasoningTokens: MetricWithProvenance<number>;
      totalRecordedTokens: MetricWithProvenance<number>;
    };
  };
  rhythm: {
    dailyActivity: DailyActivityPoint[];
    monthlyActivity: MonthlyActivityPoint[];
    weekdayActivity: WeekdayActivityPoint[];
    hourlyActivity: MetricWithProvenance<HourlyActivityPoint[]>;
    mostActiveMonth: MetricWithProvenance<MonthlyActivityPoint>;
    mostActiveWeekday: MetricWithProvenance<WeekdayActivityPoint>;
    longestStreak: MetricWithProvenance<StreakInfo>;
    currentStreak: MetricWithProvenance<StreakInfo>;
  };
  models: {
    modelDiversityCount: MetricWithProvenance<number>;
    topModelByRequests: MetricWithProvenance<ModelRequestShare>;
    topModelByTokens: MetricWithProvenance<ModelTokenShare>;
    byRequests: MetricWithProvenance<ModelRequestShare[]>;
    byTokens: MetricWithProvenance<ModelTokenShare[]>;
  };
  workspaces: {
    distinctWorkspaces: MetricWithProvenance<number>;
    mostActiveWorkspace: MetricWithProvenance<WorkspaceActivityItem>;
    distribution: MetricWithProvenance<WorkspaceActivityItem[]>;
  };
  longestSession: {
    byElapsedTime: MetricWithProvenance<LongestSessionInfo>;
    byStepCount: MetricWithProvenance<LongestSessionInfo>;
  };
  taskCategories: {
    categories: MetricWithProvenance<TaskCategoryShare[]>;
    topCategory: MetricWithProvenance<TaskCategoryShare>;
  };
  archetype: {
    archetype: MetricWithProvenance<DeveloperArchetype>;
  };
  standoutMoments: {
    moments: StandoutMoment[];
  };
  availableWorkspaces: Array<{
    workspaceId: string;
    label: string;
    anonymizedLabel: string;
    sessions: number;
  }>;
  excludedWorkspaceIds: string[];
}

export type CardId =
  | "card-1"
  | "card-2"
  | "card-3"
  | "card-4"
  | "card-5"
  | "card-6"
  | "card-7"
  | "card-8"
  | "card-9"
  | "card-10";

export type ExportAspect = "portrait" | "square" | "landscape";
export type ExportFormat = "png" | "pdf" | "json";
