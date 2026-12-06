import type {
  CoveragePeriod,
  LongestSessionInfo,
  MetricWithProvenance,
  NormalizedSession
} from "@agy-wrapped/shared";
import { makeMetric } from "./provenance.js";

export interface SessionMetrics {
  totalSessions: MetricWithProvenance<number>;
  totalSteps: MetricWithProvenance<number>;
  userPrompts: MetricWithProvenance<number>;
  modelResponses: MetricWithProvenance<number>;
  toolInvocations: MetricWithProvenance<number>;
  longestByElapsedTime: MetricWithProvenance<LongestSessionInfo>;
  longestByStepCount: MetricWithProvenance<LongestSessionInfo>;
}

export function computeSessionMetrics(
  sessions: NormalizedSession[],
  coveragePeriod: CoveragePeriod,
  workspaceAnonMap: Map<string, string>,
  includeTitles = false
): SessionMetrics {
  const count = sessions.length;

  let stepTotal = 0;
  let userPromptTotal = 0;
  let modelResponseTotal = 0;
  let toolInvocationTotal = 0;

  let bestElapsed: { info: LongestSessionInfo; elapsedMs: number } | null = null;
  let bestSteps: { info: LongestSessionInfo; steps: number } | null = null;
  let sessionsWithElapsed = 0;

  sessions.forEach((session, idx) => {
    const steps = session.events.length;
    stepTotal += steps;

    for (const ev of session.events) {
      if (ev.role === "user") userPromptTotal += 1;
      if (ev.role === "assistant") modelResponseTotal += 1;
      if (ev.toolNames) toolInvocationTotal += ev.toolNames.length;
    }

    const timestamps = session.events
      .map((e) => (e.timestamp ? Date.parse(e.timestamp) : Number.NaN))
      .filter((ms) => !Number.isNaN(ms))
      .sort((a, b) => a - b);

    const startMs =
      timestamps.length >= 2
        ? timestamps[0]!
        : session.startedAt
          ? Date.parse(session.startedAt)
          : Number.NaN;
    const endMs =
      timestamps.length >= 2
        ? timestamps[timestamps.length - 1]!
        : session.endedAt
          ? Date.parse(session.endedAt)
          : Number.NaN;

    const hasValidSpan =
      !Number.isNaN(startMs) && !Number.isNaN(endMs) && endMs > startMs;
    const elapsedMs = hasValidSpan ? endMs - startMs : undefined;

    const wsAnon = session.workspaceId
      ? workspaceAnonMap.get(session.workspaceId)
      : undefined;

    const baseInfo: LongestSessionInfo = {
      sessionId: session.id,
      anonymizedTitle: `Session #${idx + 1}`,
      title: includeTitles ? session.title : undefined,
      source: session.source,
      workspaceId: session.workspaceId,
      workspaceLabel: session.workspaceLabel,
      workspaceAnonymizedLabel: wsAnon,
      startedAt: !Number.isNaN(startMs) ? new Date(startMs).toISOString() : undefined,
      endedAt: !Number.isNaN(endMs) ? new Date(endMs).toISOString() : undefined,
      elapsedMs,
      steps
    };

    if (elapsedMs !== undefined) {
      sessionsWithElapsed += 1;
      if (!bestElapsed || elapsedMs > bestElapsed.elapsedMs) {
        bestElapsed = { info: baseInfo, elapsedMs };
      }
    }

    if (!bestSteps || steps > bestSteps.steps) {
      bestSteps = { info: baseInfo, steps };
    }
  });

  return {
    totalSessions: makeMetric(count > 0 ? count : null, {
      status: count > 0 ? "measured" : "unavailable",
      unit: "sessions",
      sourceFields: ["session.id"],
      definition: "Unique deduplicated conversation sessions within the selected date range.",
      coveragePeriod
    }),
    totalSteps: makeMetric(stepTotal > 0 ? stepTotal : null, {
      status: stepTotal > 0 ? "measured" : "unavailable",
      unit: "steps",
      sourceFields: ["events"],
      definition: "Total recorded timeline steps (user inputs, model planner turns, and tool steps).",
      coveragePeriod
    }),
    userPrompts: makeMetric(count > 0 ? userPromptTotal : null, {
      status: count > 0 ? "measured" : "unavailable",
      unit: "prompts",
      sourceFields: ["events.role=user"],
      definition: "Recorded user input steps across deduplicated sessions.",
      coveragePeriod
    }),
    modelResponses: makeMetric(count > 0 ? modelResponseTotal : null, {
      status: count > 0 ? "measured" : "unavailable",
      unit: "responses",
      sourceFields: ["events.role=assistant"],
      definition: "Recorded model planner response turns across deduplicated sessions.",
      coveragePeriod
    }),
    toolInvocations: makeMetric(count > 0 ? toolInvocationTotal : null, {
      status: count > 0 ? "measured" : "unavailable",
      unit: "tool calls",
      sourceFields: ["events.toolNames"],
      definition: "Total tool calls invoked by model turns where tool metadata was recorded.",
      coveragePeriod
    }),
    longestByElapsedTime: makeMetric(bestElapsed ? (bestElapsed as { info: LongestSessionInfo }).info : null, {
      status: bestElapsed ? "derived" : "unavailable",
      unit: "milliseconds",
      sourceFields: ["events.timestamp", "session.startedAt", "session.endedAt"],
      definition:
        "Elapsed span between the first and last recorded timestamp in a session. Elapsed span does not imply continuous active work.",
      coveragePeriod,
      measuredSessions: sessionsWithElapsed,
      totalSessions: count,
      notes: bestElapsed
        ? sessionsWithElapsed < count
          ? `Elapsed duration available for ${sessionsWithElapsed} of ${count} sessions.`
          : undefined
        : "Sessions lack multi-point timestamps needed to compute elapsed duration."
    }),
    longestByStepCount: makeMetric(bestSteps ? (bestSteps as { info: LongestSessionInfo }).info : null, {
      status: bestSteps ? "measured" : "unavailable",
      unit: "steps",
      sourceFields: ["events"],
      definition: "Session with the highest number of recorded timeline steps.",
      coveragePeriod
    })
  };
}
