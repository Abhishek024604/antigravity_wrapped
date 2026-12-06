import type {
  CoveragePeriod,
  DeveloperArchetype,
  HourlyActivityPoint,
  MetricWithProvenance,
  TaskCategoryShare,
  WorkspaceActivityItem
} from "@agy-wrapped/shared";
import { makeMetric } from "./provenance.js";

export interface ArchetypeInputs {
  totalSessions: number;
  activeDays: number;
  longestStreakDays: number;
  distinctWorkspaces: number;
  toolInvocations: number;
  hourlyActivity: HourlyActivityPoint[] | null;
  categories: TaskCategoryShare[] | null;
  workspaces: WorkspaceActivityItem[] | null;
  modelDiversity: number;
  modelMeasuredSessions?: number;
}

export function computeDeveloperArchetype(
  inputs: ArchetypeInputs,
  coveragePeriod: CoveragePeriod
): MetricWithProvenance<DeveloperArchetype> {
  const definition =
    "Playful developer archetype derived deterministically from documented activity ratios (late-night share, workspace breadth, task categories, streak length, and tool usage).";

  if (inputs.totalSessions < 3) {
    return makeMetric<DeveloperArchetype>(null, {
      status: "unavailable",
      unit: "archetype",
      sourceFields: ["totalSessions", "rhythm", "taskCategories", "workspaces"],
      definition,
      coveragePeriod,
      notes: "At least 3 recorded sessions are required to derive an archetype."
    });
  }

  const catShare = (id: string) =>
    inputs.categories?.find((c) => c.id === id)?.sharePercent ?? 0;

  const totalHourlyEvents =
    inputs.hourlyActivity?.reduce((acc, h) => acc + h.events, 0) ?? 0;
  const nightEvents =
    inputs.hourlyActivity
      ?.filter((h) => h.hour >= 22 || h.hour <= 4)
      .reduce((acc, h) => acc + h.events, 0) ?? 0;
  const nightShare =
    totalHourlyEvents > 0 ? Number(((nightEvents / totalHourlyEvents) * 100).toFixed(1)) : 0;

  const avgToolsPerSession = Number(
    (inputs.toolInvocations / Math.max(1, inputs.totalSessions)).toFixed(1)
  );
  const modelVal =
    inputs.modelMeasuredSessions !== undefined &&
    inputs.modelMeasuredSessions > 0 &&
    inputs.modelMeasuredSessions < inputs.totalSessions
      ? `${inputs.modelDiversity} (${inputs.modelMeasuredSessions}/${inputs.totalSessions})`
      : String(inputs.modelDiversity);

  // Rule scoring
  const candidates: Array<{
    score: number;
    archetype: DeveloperArchetype;
  }> = [
    {
      score:
        (catShare("debugging") >= 25 ? 40 : catShare("debugging")) +
        (catShare("testing") * 0.5),
      archetype: {
        id: "debugging-detective",
        title: "The Debugging Detective",
        subtitle: "Zero tolerance for elusive edge cases",
        description:
          "You leaned on agents to trace root causes, isolate failures, and verify fixes with methodical precision.",
        signals: [
          { label: "Debugging share", value: `${catShare("debugging")}%` },
          { label: "Testing share", value: `${catShare("testing")}%` },
          { label: "Tool calls / session", value: String(avgToolsPerSession) }
        ],
        accentColor: "#FF4D6D"
      }
    },
    {
      score:
        (catShare("refactoring") * 1.4) +
        (inputs.modelDiversity >= 3 ? 15 : 0),
      archetype: {
        id: "architecture-thinker",
        title: "The Architecture Thinker",
        subtitle: "Clean boundaries before fast hacks",
        description:
          "You favored structural clarity, decoupling, and thoughtful design iterations across multiple models.",
        signals: [
          { label: "Refactoring share", value: `${catShare("refactoring")}%` },
          { label: "Distinct models", value: modelVal },
          { label: "Active days", value: String(inputs.activeDays) }
        ],
        accentColor: "#3B82F6"
      }
    },
    {
      score:
        (nightShare >= 22 ? 45 : nightShare) +
        (inputs.modelDiversity >= 2 ? 10 : 0),
      archetype: {
        id: "midnight-experimenter",
        title: "The Midnight Experimenter",
        subtitle: "Peak momentum after dark",
        description:
          "A notable share of your agent sessions sparked late at night, turning quiet hours into shipping sprints.",
        signals: [
          { label: "Late-night events (22:00-04:59)", value: `${nightShare}%` },
          { label: "Longest streak", value: `${inputs.longestStreakDays} days` },
          { label: "Models explored", value: modelVal }
        ],
        accentColor: "#8B5CF6"
      }
    },
    {
      score:
        (inputs.distinctWorkspaces >= 4 ? 38 : inputs.distinctWorkspaces * 7) +
        (avgToolsPerSession >= 4 ? 15 : 0),
      archetype: {
        id: "parallel-builder",
        title: "The Parallel Builder",
        subtitle: "Shipping across multiple codebases",
        description:
          "You kept multiple workspaces moving in tandem, orchestrating agent workflows across projects.",
        signals: [
          { label: "Distinct workspaces", value: String(inputs.distinctWorkspaces) },
          { label: "Total sessions", value: String(inputs.totalSessions) },
          { label: "Tools / session", value: String(avgToolsPerSession) }
        ],
        accentColor: "#00E599"
      }
    },
    {
      score:
        (inputs.longestStreakDays >= 7 ? 35 : inputs.longestStreakDays * 3) +
        (catShare("coding") * 0.6),
      archetype: {
        id: "rapid-prototyper",
        title: "The Rapid Prototyper",
        subtitle: "Idea to working build in record time",
        description:
          "Consistent streaks and implementation-heavy runs powered steady shipping velocity all year.",
        signals: [
          { label: "Longest streak", value: `${inputs.longestStreakDays} days` },
          { label: "Coding share", value: `${catShare("coding")}%` },
          { label: "Active days", value: String(inputs.activeDays) }
        ],
        accentColor: "#FFB800"
      }
    }
  ];

  candidates.sort((a, b) => b.score - a.score);
  const chosen = candidates[0]!.archetype;

  return makeMetric(chosen, {
    status: "estimated",
    unit: "archetype",
    sourceFields: [
      "rhythm.hourlyActivity",
      "rhythm.longestStreak",
      "workspaces.distinctWorkspaces",
      "taskCategories.categories",
      "models.modelDiversityCount"
    ],
    definition,
    coveragePeriod,
    notes: "Entertainment summary computed from transparent local activity heuristics."
  });
}
