import type {
  AntigravitySource,
  DeduplicationSummary,
  NormalizedDataset,
  NormalizedSession
} from "@agy-wrapped/shared";

const SOURCE_PRECEDENCE: Record<AntigravitySource, number> = {
  hub: 4,
  ide: 3,
  cli: 2,
  unknown: 1
};

export interface NormalizeFilterOptions {
  fromDate?: string; // YYYY-MM-DD in display timezone
  toDate?: string;   // YYYY-MM-DD in display timezone
  timezone: string;
  excludeWorkspaceIds?: string[];
}

export interface NormalizeResult {
  sessions: NormalizedSession[];
  deduplication: DeduplicationSummary;
  availableWorkspaces: Array<{
    workspaceId: string;
    label: string;
    anonymizedLabel: string;
    sessions: number;
  }>;
  excludedWorkspaceIds: string[];
}

export function getLocalDateParts(
  utcIso: string,
  timezone: string
): { date: string; month: string; monthLabel: string; weekday: number; hour: number } | null {
  const ms = Date.parse(utcIso);
  if (Number.isNaN(ms)) return null;
  const d = new Date(ms);

  const dateFmt = new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  });
  const date = dateFmt.format(d); // YYYY-MM-DD

  const partsFmt = new Intl.DateTimeFormat("en-US", {
    timeZone: timezone,
    year: "numeric",
    month: "short",
    weekday: "short",
    hour: "2-digit",
    hour12: false
  });
  const parts = partsFmt.formatToParts(d);
  const map: Record<string, string> = {};
  for (const p of parts) {
    map[p.type] = p.value;
  }

  const weekdayStr = map.weekday ?? "Mon";
  const weekdayMap: Record<string, number> = {
    Sun: 0,
    Mon: 1,
    Tue: 2,
    Wed: 3,
    Thu: 4,
    Fri: 5,
    Sat: 6
  };

  let hour = Number.parseInt(map.hour ?? "0", 10);
  if (hour === 24) hour = 0;

  return {
    date,
    month: date.slice(0, 7),
    monthLabel: `${map.month ?? ""} ${date.slice(0, 4)}`.trim(),
    weekday: weekdayMap[weekdayStr] ?? 0,
    hour: Number.isFinite(hour) ? hour : 0
  };
}

function sessionRichnessScore(session: NormalizedSession): number {
  let score = session.events.length * 100;
  if (session.workspaceId) score += 20;
  const hasTokens = session.events.some(
    (e) => e.promptTokens !== undefined || e.outputTokens !== undefined
  );
  if (hasTokens) score += 15;
  if (session.startedAt && session.endedAt) score += 5;
  score += SOURCE_PRECEDENCE[session.source] ?? 0;
  return score;
}

export function deduplicateSessions(sessions: NormalizedSession[]): {
  uniqueSessions: NormalizedSession[];
  deduplication: DeduplicationSummary;
} {
  const byId = new Map<string, NormalizedSession[]>();
  for (const s of sessions) {
    const list = byId.get(s.id);
    if (list) {
      list.push(s);
    } else {
      byId.set(s.id, [s]);
    }
  }

  const uniqueSessions: NormalizedSession[] = [];
  let overlappingSessionIdsCount = 0;

  for (const group of byId.values()) {
    if (group.length > 1) {
      overlappingSessionIdsCount += 1;
    }
    const sorted = [...group].sort((a, b) => {
      const diff = sessionRichnessScore(b) - sessionRichnessScore(a);
      if (diff !== 0) return diff;
      return a.adapterId.localeCompare(b.adapterId);
    });
    uniqueSessions.push(sorted[0]!);
  }

  return {
    uniqueSessions,
    deduplication: {
      rawSessions: sessions.length,
      uniqueSessions: uniqueSessions.length,
      duplicatesCollapsed: sessions.length - uniqueSessions.length,
      overlappingSessionIdsCount,
      rule: "Unique by session ID; prefer copy with more events, then richer metadata, then source priority (hub > ide > cli > unknown)."
    }
  };
}

export function normalizeAndFilterDataset(
  dataset: NormalizedDataset,
  options: NormalizeFilterOptions
): NormalizeResult {
  const { uniqueSessions, deduplication } = deduplicateSessions(dataset.sessions);
  const excludeSet = new Set(options.excludeWorkspaceIds ?? []);

  // Date filter first so availableWorkspaces reflects the period
  const dateFiltered: NormalizedSession[] = [];
  for (const session of uniqueSessions) {
    const filteredEvents = session.events.filter((ev) => {
      if (!ev.timestamp) {
        // Keep events without timestamp only if no date filter or session boundary matches
        return !options.fromDate && !options.toDate;
      }
      const local = getLocalDateParts(ev.timestamp, options.timezone);
      if (!local) return false;
      if (options.fromDate && local.date < options.fromDate) return false;
      if (options.toDate && local.date > options.toDate) return false;
      return true;
    });

    if (filteredEvents.length > 0) {
      const tsList = filteredEvents
        .map((e) => e.timestamp)
        .filter((t): t is string => Boolean(t))
        .sort();
      dateFiltered.push({
        ...session,
        startedAt: tsList[0] ?? session.startedAt,
        endedAt: tsList[tsList.length - 1] ?? session.endedAt,
        events: filteredEvents
      });
    } else if (session.startedAt && !session.events.some((e) => e.timestamp)) {
      const local = getLocalDateParts(session.startedAt, options.timezone);
      if (
        local &&
        (!options.fromDate || local.date >= options.fromDate) &&
        (!options.toDate || local.date <= options.toDate)
      ) {
        dateFiltered.push(session);
      }
    }
  }

  // Build deterministic workspace anonymization labels across all workspaces in period
  const wsCounts = new Map<string, { label: string; sessions: number }>();
  for (const s of dateFiltered) {
    if (!s.workspaceId || !s.workspaceLabel) continue;
    const prev = wsCounts.get(s.workspaceId);
    wsCounts.set(s.workspaceId, {
      label: s.workspaceLabel,
      sessions: (prev?.sessions ?? 0) + 1
    });
  }

  const sortedWs = [...wsCounts.entries()].sort((a, b) => b[1].sessions - a[1].sessions);
  const availableWorkspaces = sortedWs.map(([workspaceId, info], idx) => ({
    workspaceId,
    label: info.label,
    anonymizedLabel: `Project ${indexToCode(idx)}`,
    sessions: info.sessions
  }));

  const finalSessions = dateFiltered.filter(
    (s) => !s.workspaceId || !excludeSet.has(s.workspaceId)
  );

  return {
    sessions: finalSessions,
    deduplication,
    availableWorkspaces,
    excludedWorkspaceIds: [...excludeSet]
  };
}

function indexToCode(idx: number): string {
  // A, B, C... Z, A1...
  if (idx < 26) {
    return String.fromCharCode(65 + idx);
  }
  return `#${idx + 1}`;
}
