import type {
  CoveragePeriod,
  MetricWithProvenance,
  NormalizedSession,
  WorkspaceActivityItem
} from "@agy-wrapped/shared";
import { makeMetric } from "./provenance.js";

export interface WorkspaceMetrics {
  distinctWorkspaces: MetricWithProvenance<number>;
  mostActiveWorkspace: MetricWithProvenance<WorkspaceActivityItem>;
  distribution: MetricWithProvenance<WorkspaceActivityItem[]>;
}

export function computeWorkspaceMetrics(
  sessions: NormalizedSession[],
  coveragePeriod: CoveragePeriod,
  workspaceAnonMap: Map<string, string>
): WorkspaceMetrics {
  const wsMap = new Map<
    string,
    { label: string; anonymizedLabel: string; sessions: number; events: number }
  >();

  let sessionsWithWorkspace = 0;

  for (const session of sessions) {
    if (!session.workspaceId || !session.workspaceLabel) continue;
    sessionsWithWorkspace += 1;
    const prev = wsMap.get(session.workspaceId) ?? {
      label: session.workspaceLabel,
      anonymizedLabel:
        workspaceAnonMap.get(session.workspaceId) ?? `Project ${wsMap.size + 1}`,
      sessions: 0,
      events: 0
    };
    prev.sessions += 1;
    prev.events += session.events.length;
    wsMap.set(session.workspaceId, prev);
  }

  const distributionList: WorkspaceActivityItem[] = [...wsMap.entries()]
    .map(([workspaceId, info]) => ({
      workspaceId,
      label: info.label,
      anonymizedLabel: info.anonymizedLabel,
      sessions: info.sessions,
      events: info.events,
      sharePercent:
        sessionsWithWorkspace > 0
          ? Number(((info.sessions / sessionsWithWorkspace) * 100).toFixed(1))
          : 0
    }))
    .sort((a, b) => b.sessions - a.sessions || b.events - a.events);

  const count = distributionList.length;
  const totalSessions = sessions.length;
  const partialNote =
    count > 0 && sessionsWithWorkspace < totalSessions
      ? `Workspace paths inferred in ${sessionsWithWorkspace} of ${totalSessions} sessions; chat-only sessions without file paths are unattributed.`
      : count > 0
        ? "Workspace names are derived from project folder names only."
        : "No workspace paths could be extracted from recorded sessions.";

  return {
    distinctWorkspaces: makeMetric(count > 0 ? count : null, {
      status: count > 0 ? "derived" : "unavailable",
      unit: "workspaces",
      sourceFields: ["session.workspaceId"],
      definition: "Distinct normalized workspaces inferred from tool file paths and metadata.",
      coveragePeriod,
      measuredSessions: sessionsWithWorkspace,
      totalSessions,
      notes: partialNote
    }),
    mostActiveWorkspace: makeMetric(distributionList[0] ?? null, {
      status: distributionList.length > 0 ? "derived" : "unavailable",
      unit: "sessions",
      sourceFields: ["session.workspaceId"],
      definition: "Workspace with the largest number of sessions (tie-break: total steps).",
      coveragePeriod,
      measuredSessions: sessionsWithWorkspace,
      totalSessions
    }),
    distribution: makeMetric(distributionList.length > 0 ? distributionList : null, {
      status: distributionList.length > 0 ? "derived" : "unavailable",
      unit: "sessions",
      sourceFields: ["session.workspaceId"],
      definition: "Distribution of sessions across inferred workspaces.",
      coveragePeriod,
      measuredSessions: sessionsWithWorkspace,
      totalSessions,
      notes: partialNote
    })
  };
}
