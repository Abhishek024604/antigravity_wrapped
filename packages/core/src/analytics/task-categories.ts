import type {
  CoveragePeriod,
  MetricWithProvenance,
  NormalizedSession,
  TaskCategoryId,
  TaskCategoryShare
} from "@agy-wrapped/shared";
import { makeMetric } from "./provenance.js";

const CATEGORY_METADATA: Record<
  TaskCategoryId,
  { label: string; ruleSummary: string }
> = {
  coding: {
    label: "Coding & Implementation",
    ruleSummary: "Prompt/tool signals for writing, creating, scaffolding, or editing code."
  },
  debugging: {
    label: "Debugging",
    ruleSummary: "Prompt signals for fixing errors, bugs, crashes, or failing tests."
  },
  testing: {
    label: "Testing",
    ruleSummary: "Prompt/command signals for unit, integration, or E2E test runs."
  },
  refactoring: {
    label: "Refactoring & Architecture",
    ruleSummary: "Prompt signals for restructuring, modularizing, or architectural design."
  },
  research: {
    label: "Research & Learning",
    ruleSummary: "Prompt or web-search signals for exploring APIs, concepts, or options."
  },
  documentation: {
    label: "Documentation",
    ruleSummary: "Prompt signals for READMEs, guides, comments, or explanations."
  },
  other: {
    label: "Other / Unclassified",
    ruleSummary: "Sessions without strong deterministic task-category signals."
  }
};

export interface TaskCategoryMetrics {
  categories: MetricWithProvenance<TaskCategoryShare[]>;
  topCategory: MetricWithProvenance<TaskCategoryShare>;
}

export function classifySessionCategory(session: NormalizedSession): TaskCategoryId {
  const scores: Record<Exclude<TaskCategoryId, "other">, number> = {
    coding: 0,
    debugging: 0,
    refactoring: 0,
    testing: 0,
    research: 0,
    documentation: 0
  };

  if (session.signals) {
    for (const key of Object.keys(scores) as Array<Exclude<TaskCategoryId, "other">>) {
      scores[key] += (session.signals.categoryMatches[key] ?? 0) * 3;
    }

    const tc = session.signals.toolCallCounts;
    const writes =
      (tc.write_file ?? 0) +
      (tc.edit_file ?? 0) +
      (tc.replace_file_content ?? 0) +
      (tc.code_action ?? 0);
    const searches =
      (tc.search_web ?? 0) +
      (tc.read_url_content ?? 0) +
      (tc.browser_subagent ?? 0);
    const reads =
      (tc.read_file ?? 0) +
      (tc.view_file ?? 0) +
      (tc.grep_search ?? 0) +
      (tc.list_directory ?? 0);
    const cmds = tc.run_command ?? 0;

    if (writes > 0) scores.coding += Math.min(3, writes);
    if (searches > 0) scores.research += Math.min(3, searches * 2);
    if (reads > 0 && writes === 0 && cmds === 0) scores.research += 1;
  } else {
    // Fallback to tool names on events if signals object wasn't precomputed
    for (const ev of session.events) {
      for (const name of ev.toolNames ?? []) {
        if (name === "write_file" || name === "edit_file") scores.coding += 1;
        if (name === "search_web") scores.research += 2;
      }
    }
  }

  let bestCat: TaskCategoryId = "other";
  let bestScore = 0;

  // Deterministic tie-break priority
  const order: Array<Exclude<TaskCategoryId, "other">> = [
    "debugging",
    "testing",
    "refactoring",
    "documentation",
    "research",
    "coding"
  ];

  for (const cat of order) {
    if (scores[cat] > bestScore) {
      bestScore = scores[cat];
      bestCat = cat;
    }
  }

  return bestScore > 0 ? bestCat : "other";
}

export function computeTaskCategoryMetrics(
  sessions: NormalizedSession[],
  coveragePeriod: CoveragePeriod
): TaskCategoryMetrics {
  if (sessions.length === 0) {
    return {
      categories: makeMetric<TaskCategoryShare[]>(null, {
        status: "unavailable",
        unit: "sessions",
        sourceFields: ["session.signals", "events.toolNames"],
        definition: "Deterministic task category heuristic based on tool calls and in-memory keyword signals.",
        coveragePeriod
      }),
      topCategory: makeMetric<TaskCategoryShare>(null, {
        status: "unavailable",
        unit: "sessions",
        sourceFields: ["session.signals", "events.toolNames"],
        definition: "Most common classified task category (excluding Unclassified unless all sessions are unclassified).",
        coveragePeriod
      })
    };
  }

  const counts = new Map<TaskCategoryId, number>();
  for (const session of sessions) {
    const cat = classifySessionCategory(session);
    counts.set(cat, (counts.get(cat) ?? 0) + 1);
  }

  const total = sessions.length;
  const list: TaskCategoryShare[] = [...counts.entries()]
    .map(([id, count]) => ({
      id,
      label: CATEGORY_METADATA[id].label,
      sessions: count,
      sharePercent: Number(((count / total) * 100).toFixed(1)),
      ruleSummary: CATEGORY_METADATA[id].ruleSummary
    }))
    .sort((a, b) => b.sessions - a.sessions || a.id.localeCompare(b.id));

  const topClassified = list.find((c) => c.id !== "other") ?? list[0] ?? null;

  return {
    categories: makeMetric(list, {
      status: "estimated",
      unit: "sessions",
      sourceFields: ["session.signals.categoryMatches", "session.signals.toolCallCounts", "events.toolNames"],
      definition:
        "Deterministic rule-based classification combining tool usage and keyword pattern matches computed without retaining prompt text.",
      coveragePeriod,
      notes: "Heuristic classification; sessions without strong signals are reported transparently as Other / Unclassified."
    }),
    topCategory: makeMetric(topClassified, {
      status: topClassified ? "estimated" : "unavailable",
      unit: "sessions",
      sourceFields: ["session.signals"],
      definition: "Top deterministic task category across sessions in the period.",
      coveragePeriod
    })
  };
}
