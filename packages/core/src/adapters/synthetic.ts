import type {
  AntigravitySource,
  NormalizedDataset,
  NormalizedEvent,
  NormalizedSession,
  SessionSignals,
  TaskCategoryId
} from "@agy-wrapped/shared";

interface SyntheticWorkspaceDef {
  id: string;
  label: string;
  weight: number;
  dominantCategory: Exclude<TaskCategoryId, "other">;
}

const SYNTHETIC_WORKSPACES: SyntheticWorkspaceDef[] = [
  { id: "ws_demo_orbit", label: "orbit-cli", weight: 32, dominantCategory: "coding" },
  { id: "ws_demo_nebula", label: "nebula-ui", weight: 26, dominantCategory: "debugging" },
  { id: "ws_demo_pulse", label: "pulse-api", weight: 19, dominantCategory: "refactoring" },
  { id: "ws_demo_atlas", label: "atlas-tests", weight: 13, dominantCategory: "testing" },
  { id: "ws_demo_docs", label: "guide-docs", weight: 10, dominantCategory: "documentation" }
];

const SYNTHETIC_MODELS = [
  { name: "gemini-3.5-pro", weight: 46, avgIn: 14500, avgCache: 9800, avgOut: 620 },
  { name: "gemini-4-hydrogen-xhigh", weight: 28, avgIn: 21000, avgCache: 16400, avgOut: 890 },
  { name: "gemini-3.5-flash", weight: 18, avgIn: 7200, avgCache: 3100, avgOut: 340 },
  { name: "gemini-3.0-thinking", weight: 8, avgIn: 11200, avgCache: 4500, avgOut: 760 }
];

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createSyntheticDataset(year = 2026): NormalizedDataset {
  const rand = mulberry32(year * 1337 + 42);
  const sessions: NormalizedSession[] = [];

  // Build deterministic active day schedule across the year including a 14-day May streak
  // and a 9-day October streak + peak day in November
  const activeDates: Array<{ month: number; day: number; sessionsOnDay: number }> = [];

  // May 4..17 streak (14 consecutive days)
  for (let d = 4; d <= 17; d++) {
    activeDates.push({ month: 5, day: d, sessionsOnDay: d === 11 ? 4 : 2 });
  }
  // Oct 12..20 streak (9 consecutive days)
  for (let d = 12; d <= 20; d++) {
    activeDates.push({ month: 10, day: d, sessionsOnDay: d === 16 ? 3 : 1 });
  }
  // Spread realistic activity across all 12 months
  const extraDayMap: Array<[number, number[]]> = [
    [1, [5, 8, 12, 19, 24]],
    [2, [2, 6, 11, 15, 21, 27]],
    [3, [3, 9, 14, 18, 22, 29]],
    [4, [1, 7, 13, 20, 26]],
    [5, [21, 25, 30]],
    [6, [3, 8, 14, 19, 26]],
    [7, [4, 10, 16, 23, 28]],
    [8, [5, 11, 17, 22, 29]],
    [9, [2, 8, 15, 21, 27]],
    [10, [4, 25, 29]],
    [11, [3, 9, 14, 18, 23, 28]],
    [12, [1, 4, 5]]
  ];

  for (const [m, days] of extraDayMap) {
    for (const d of days) {
      const count = m === 11 && d === 18 ? 5 : rand() > 0.68 ? 2 : 1;
      activeDates.push({ month: m, day: d, sessionsOnDay: count });
    }
  }

  let seq = 1;
  for (const entry of activeDates) {
    for (let s = 0; s < entry.sessionsOnDay; s++) {
      const id = `synth-${year}-${String(seq).padStart(4, "0")}`;
      seq += 1;

      const source: AntigravitySource =
        seq % 5 === 0 ? "cli" : seq % 2 === 0 ? "ide" : "hub";
      const ws = pickWeighted(SYNTHETIC_WORKSPACES, rand);
      const modelDef = pickWeighted(SYNTHETIC_MODELS, rand);

      // Evening/afternoon developer rhythm
      const baseHour =
        rand() > 0.35 ? 10 + Math.floor(rand() * 11) : 21 + Math.floor(rand() * 3);
      const startMinute = Math.floor(rand() * 50);
      const startMs = Date.UTC(
        year,
        entry.month - 1,
        entry.day,
        baseHour % 24,
        startMinute,
        0
      );

      const isLongest = entry.month === 11 && entry.day === 18 && s === 0;
      const turnCount = isLongest ? 18 : 3 + Math.floor(rand() * 7);
      const stepGapMs = isLongest ? 260_000 : 45_000 + Math.floor(rand() * 180_000);

      const events: NormalizedEvent[] = [];
      const signals: SessionSignals = {
        toolCallCounts: {},
        categoryMatches: {
          coding: 0,
          debugging: 0,
          refactoring: 0,
          testing: 0,
          research: 0,
          documentation: 0
        }
      };

      const cat =
        rand() > 0.28
          ? ws.dominantCategory
          : (["coding", "debugging", "refactoring", "testing", "research", "documentation"][
              Math.floor(rand() * 6)
            ] as Exclude<TaskCategoryId, "other">);
      signals.categoryMatches[cat] += 1;

      for (let t = 0; t < turnCount; t++) {
        const ts = new Date(startMs + t * stepGapMs).toISOString();
        if (t % 3 === 0) {
          events.push({
            id: `${id}:e${t}`,
            sessionId: id,
            stepIndex: t,
            timestamp: ts,
            role: "user",
            eventType: "USER_INPUT"
          });
        } else {
          const jitter = 0.7 + rand() * 0.65;
          const toolName =
            cat === "testing"
              ? "run_command"
              : cat === "research"
                ? "search_web"
                : t % 2 === 0
                  ? "edit_file"
                  : "read_file";
          signals.toolCallCounts[toolName] =
            (signals.toolCallCounts[toolName] ?? 0) + 1;

          events.push({
            id: `${id}:e${t}`,
            sessionId: id,
            stepIndex: t,
            timestamp: ts,
            role: "assistant",
            model: modelDef.name,
            eventType: "PLANNER_RESPONSE",
            promptTokens: Math.round(modelDef.avgIn * jitter),
            cachedTokens: Math.round(modelDef.avgCache * jitter),
            outputTokens: Math.round(modelDef.avgOut * jitter),
            toolNames: [toolName]
          });
        }
      }

      const sessionObj: NormalizedSession = {
        id,
        source,
        adapterId: "synthetic-demo",
        startedAt: events[0]?.timestamp,
        endedAt: events[events.length - 1]?.timestamp,
        workspaceId: ws.id,
        workspaceLabel: ws.label,
        title: `Synthetic session in ${ws.label}`,
        events,
        signals
      };

      sessions.push(sessionObj);

      // Inject 6 overlapping IDE/Hub duplicate copies to exercise deduplication
      if (seq % 15 === 0) {
        sessions.push({
          ...sessionObj,
          source: source === "hub" ? "ide" : "hub",
          events: sessionObj.events.slice(0, Math.max(1, sessionObj.events.length - 1))
        });
      }
    }
  }

  return {
    schemaVersion: 1,
    generatedAt: new Date().toISOString(),
    dateRange: {
      from: `${year}-01-01`,
      to: `${year}-12-31`
    },
    sessions,
    warnings: []
  };
}

function pickWeighted<T extends { weight: number }>(
  items: T[],
  rand: () => number
): T {
  const total = items.reduce((sum, i) => sum + i.weight, 0);
  let target = rand() * total;
  for (const item of items) {
    target -= item.weight;
    if (target <= 0) return item;
  }
  return items[items.length - 1]!;
}
