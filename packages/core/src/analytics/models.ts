import {
  formatModelDisplayName,
  type CoveragePeriod,
  type MetricWithProvenance,
  type ModelRequestShare,
  type ModelTokenShare,
  type NormalizedSession
} from "@agy-wrapped/shared";
import { computeLocalDateSpan, makeMetric } from "./provenance.js";

export interface ModelMetrics {
  modelDiversityCount: MetricWithProvenance<number>;
  topModelByRequests: MetricWithProvenance<ModelRequestShare>;
  topModelByTokens: MetricWithProvenance<ModelTokenShare>;
  byRequests: MetricWithProvenance<ModelRequestShare[]>;
  byTokens: MetricWithProvenance<ModelTokenShare[]>;
}

export function computeModelMetrics(
  sessions: NormalizedSession[],
  coveragePeriod: CoveragePeriod
): ModelMetrics {
  const reqMap = new Map<string, number>();
  const tokMap = new Map<
    string,
    { input: number; output: number; cached: number; reasoning: number; hasTokens: boolean }
  >();

  let totalRequestsWithModel = 0;
  let sessionsWithModel = 0;
  let sessionsWithModelTokens = 0;
  const modelTimestamps: Array<string | undefined> = [];
  const modelTokenTimestamps: Array<string | undefined> = [];

  for (const session of sessions) {
    let sessionHasModel = false;
    let sessionHasModelTok = false;

    for (const ev of session.events) {
      if (!ev.model) continue;
      const model = ev.model;
      sessionHasModel = true;
      modelTimestamps.push(ev.timestamp ?? session.startedAt);

      reqMap.set(model, (reqMap.get(model) ?? 0) + 1);
      totalRequestsWithModel += 1;

      const cur = tokMap.get(model) ?? {
        input: 0,
        output: 0,
        cached: 0,
        reasoning: 0,
        hasTokens: false
      };

      if (
        typeof ev.promptTokens === "number" ||
        typeof ev.outputTokens === "number" ||
        typeof ev.cachedTokens === "number" ||
        typeof ev.reasoningTokens === "number"
      ) {
        cur.hasTokens = true;
        sessionHasModelTok = true;
        modelTokenTimestamps.push(ev.timestamp ?? session.startedAt);
        cur.input += ev.promptTokens ?? 0;
        cur.output += ev.outputTokens ?? 0;
        cur.cached += ev.cachedTokens ?? 0;
        cur.reasoning += ev.reasoningTokens ?? 0;
      }

      tokMap.set(model, cur);
    }

    if (sessionHasModel) sessionsWithModel += 1;
    if (sessionHasModelTok) sessionsWithModelTokens += 1;
  }

  const byRequestsList: ModelRequestShare[] = [...reqMap.entries()]
    .map(([model, requests]) => ({
      model,
      displayName: formatModelDisplayName(model),
      requests,
      sharePercent:
        totalRequestsWithModel > 0
          ? Number(((requests / totalRequestsWithModel) * 100).toFixed(1))
          : 0
    }))
    .sort((a, b) => b.requests - a.requests || a.model.localeCompare(b.model));

  const tokenRowsRaw = [...tokMap.entries()]
    .filter(([, v]) => v.hasTokens)
    .map(([model, v]) => ({
      model,
      displayName: formatModelDisplayName(model),
      inputTokens: v.input,
      outputTokens: v.output,
      cachedTokens: v.cached,
      reasoningTokens: v.reasoning,
      totalTokens: v.input + v.cached + v.output + v.reasoning
    }));

  const grandTotalTokens = tokenRowsRaw.reduce((acc, r) => acc + r.totalTokens, 0);
  const byTokensList: ModelTokenShare[] = tokenRowsRaw
    .map((r) => ({
      ...r,
      sharePercent:
        grandTotalTokens > 0
          ? Number(((r.totalTokens / grandTotalTokens) * 100).toFixed(1))
          : 0
    }))
    .sort((a, b) => b.totalTokens - a.totalTokens || a.model.localeCompare(b.model));

  const diversityCount = byRequestsList.length;
  const totalSessions = sessions.length;
  const modelRange = computeLocalDateSpan(modelTimestamps, coveragePeriod.timezone);
  const modelTokenRange = computeLocalDateSpan(modelTokenTimestamps, coveragePeriod.timezone);

  const modelRangeSuffix = modelRange ? ` (${modelRange.from} → ${modelRange.to})` : "";
  const partialModelNote =
    sessionsWithModel > 0 && sessionsWithModel < totalSessions
      ? `Model identifiers logged in ${sessionsWithModel} of ${totalSessions} sessions${modelRangeSuffix}; older Antigravity transcripts omitted model fields.`
      : undefined;

  const modelTokenRangeSuffix = modelTokenRange
    ? ` (${modelTokenRange.from} → ${modelTokenRange.to})`
    : "";
  const partialModelTokenNote =
    sessionsWithModelTokens > 0 && sessionsWithModelTokens < totalSessions
      ? `Model token counts logged in ${sessionsWithModelTokens} of ${totalSessions} sessions${modelTokenRangeSuffix}.`
      : undefined;

  return {
    modelDiversityCount: makeMetric(diversityCount > 0 ? diversityCount : null, {
      status: diversityCount > 0 ? "measured" : "unavailable",
      unit: "models",
      sourceFields: ["events.model"],
      definition: "Count of distinct model identifiers recorded across model responses.",
      coveragePeriod,
      measuredSessions: sessionsWithModel,
      totalSessions,
      coverageRange: modelRange,
      notes: partialModelNote
    }),
    topModelByRequests: makeMetric(byRequestsList[0] ?? null, {
      status: byRequestsList.length > 0 ? "derived" : "unavailable",
      unit: "requests",
      sourceFields: ["events.model"],
      definition:
        "Model with the highest share of recorded model request turns (denominator: requests with model field).",
      coveragePeriod,
      measuredSessions: sessionsWithModel,
      totalSessions,
      coverageRange: modelRange,
      notes: partialModelNote
    }),
    topModelByTokens: makeMetric(byTokensList[0] ?? null, {
      status: byTokensList.length > 0 ? "derived" : "unavailable",
      unit: "tokens",
      sourceFields: [
        "events.model",
        "events.promptTokens",
        "events.cachedTokens",
        "events.outputTokens"
      ],
      definition:
        "Model with the highest share of recorded total tokens (denominator: total tokens across model turns).",
      coveragePeriod,
      measuredSessions: sessionsWithModelTokens,
      totalSessions,
      coverageRange: modelTokenRange,
      notes: partialModelTokenNote
    }),
    byRequests: makeMetric(byRequestsList.length > 0 ? byRequestsList : null, {
      status: byRequestsList.length > 0 ? "measured" : "unavailable",
      unit: "% of requests",
      sourceFields: ["events.model"],
      definition:
        "Share of model requests: model request count divided by total model requests. Kept separate from token share.",
      coveragePeriod,
      measuredSessions: sessionsWithModel,
      totalSessions,
      coverageRange: modelRange,
      notes: partialModelNote
    }),
    byTokens: makeMetric(byTokensList.length > 0 ? byTokensList : null, {
      status: byTokensList.length > 0 ? "derived" : "unavailable",
      unit: "% of tokens",
      sourceFields: [
        "events.model",
        "events.promptTokens",
        "events.cachedTokens",
        "events.outputTokens"
      ],
      definition:
        "Share of total recorded tokens (input + cached + output + reasoning) per model. Kept separate from request share.",
      coveragePeriod,
      measuredSessions: sessionsWithModelTokens,
      totalSessions,
      coverageRange: modelTokenRange,
      notes:
        byTokensList.length > 0
          ? partialModelTokenNote
          : "No token fields recorded alongside model identifiers."
    })
  };
}
