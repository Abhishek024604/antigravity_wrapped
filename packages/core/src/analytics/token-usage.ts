import type {
  CoveragePeriod,
  MetricWithProvenance,
  NormalizedSession
} from "@agy-wrapped/shared";
import { computeLocalDateSpan, makeMetric } from "./provenance.js";

export interface TokenMetrics {
  inputTokens: MetricWithProvenance<number>;
  outputTokens: MetricWithProvenance<number>;
  cachedTokens: MetricWithProvenance<number>;
  reasoningTokens: MetricWithProvenance<number>;
  totalRecordedTokens: MetricWithProvenance<number>;
}

export function computeTokenMetrics(
  sessions: NormalizedSession[],
  coveragePeriod: CoveragePeriod
): TokenMetrics {
  let inputSum = 0;
  let outputSum = 0;
  let cachedSum = 0;
  let reasoningSum = 0;

  let hasInput = false;
  let hasOutput = false;
  let hasCached = false;
  let hasReasoning = false;
  let sessionsWithTokens = 0;
  const tokenTimestamps: Array<string | undefined> = [];

  for (const session of sessions) {
    let sessionHasToken = false;
    for (const ev of session.events) {
      let evHasToken = false;
      if (typeof ev.promptTokens === "number") {
        inputSum += ev.promptTokens;
        hasInput = true;
        evHasToken = true;
      }
      if (typeof ev.outputTokens === "number") {
        outputSum += ev.outputTokens;
        hasOutput = true;
        evHasToken = true;
      }
      if (typeof ev.cachedTokens === "number") {
        cachedSum += ev.cachedTokens;
        hasCached = true;
        evHasToken = true;
      }
      if (typeof ev.reasoningTokens === "number") {
        reasoningSum += ev.reasoningTokens;
        hasReasoning = true;
        evHasToken = true;
      }
      if (evHasToken) {
        sessionHasToken = true;
        tokenTimestamps.push(ev.timestamp ?? session.startedAt);
      }
    }
    if (sessionHasToken) sessionsWithTokens += 1;
  }

  const totalSessions = sessions.length;
  const coverageRange = computeLocalDateSpan(tokenTimestamps, coveragePeriod.timezone);
  const rangeSuffix = coverageRange ? ` (${coverageRange.from} → ${coverageRange.to})` : "";
  const partialNote =
    sessionsWithTokens > 0 && sessionsWithTokens < totalSessions
      ? `Token telemetry logged in ${sessionsWithTokens} of ${totalSessions} sessions${rangeSuffix}; older Antigravity transcripts omitted token fields.`
      : undefined;

  const hasAnyToken = hasInput || hasOutput || hasCached || hasReasoning;
  const totalSum = inputSum + cachedSum + outputSum + reasoningSum;

  return {
    inputTokens: makeMetric(hasInput ? inputSum : null, {
      status: hasInput ? "measured" : "unavailable",
      unit: "tokens",
      sourceFields: ["events.promptTokens (input_tokens)"],
      definition: "Sum of uncached input/prompt tokens recorded on model turns.",
      coveragePeriod,
      measuredSessions: sessionsWithTokens,
      totalSessions,
      coverageRange,
      notes: hasInput ? partialNote : "No input token fields found in recorded sessions."
    }),
    outputTokens: makeMetric(hasOutput ? outputSum : null, {
      status: hasOutput ? "measured" : "unavailable",
      unit: "tokens",
      sourceFields: ["events.outputTokens (output_tokens)"],
      definition: "Sum of output/completion tokens recorded on model turns.",
      coveragePeriod,
      measuredSessions: sessionsWithTokens,
      totalSessions,
      coverageRange,
      notes: hasOutput ? partialNote : "No output token fields found in recorded sessions."
    }),
    cachedTokens: makeMetric(hasCached ? cachedSum : null, {
      status: hasCached ? "measured" : "unavailable",
      unit: "tokens",
      sourceFields: ["events.cachedTokens (cache_read_tokens)"],
      definition: "Sum of cached context read tokens recorded on model turns.",
      coveragePeriod,
      measuredSessions: sessionsWithTokens,
      totalSessions,
      coverageRange,
      notes: hasCached ? partialNote : "No cache_read_tokens fields found in recorded sessions."
    }),
    reasoningTokens: makeMetric(hasReasoning ? reasoningSum : null, {
      status: hasReasoning ? "measured" : "unavailable",
      unit: "tokens",
      sourceFields: ["events.reasoningTokens"],
      definition: "Sum of reasoning/thought tokens where explicitly separated by source logs.",
      coveragePeriod,
      measuredSessions: sessionsWithTokens,
      totalSessions,
      coverageRange: hasReasoning ? coverageRange : undefined,
      notes: hasReasoning ? partialNote : "Source logs did not report separate reasoning_tokens."
    }),
    totalRecordedTokens: makeMetric(hasAnyToken ? totalSum : null, {
      status: hasAnyToken ? "derived" : "unavailable",
      unit: "tokens",
      sourceFields: [
        "events.promptTokens",
        "events.cachedTokens",
        "events.outputTokens",
        "events.reasoningTokens"
      ],
      definition:
        "Documented formula: input_tokens + cache_read_tokens + output_tokens + reasoning_tokens (only across events reporting token telemetry).",
      coveragePeriod,
      measuredSessions: sessionsWithTokens,
      totalSessions,
      coverageRange,
      notes: hasAnyToken
        ? partialNote
        : "No token fields recorded in source data; unavailable rather than zero."
    })
  };
}
