import {
  formatNumber,
  type CoveragePeriod,
  type DailyActivityPoint,
  type MonthlyActivityPoint,
  type StandoutMoment,
  type WorkspaceActivityItem
} from "@agy-wrapped/shared";

export interface HighlightInputs {
  dailyActivity: DailyActivityPoint[];
  monthlyActivity: MonthlyActivityPoint[];
  mostActiveWorkspace: WorkspaceActivityItem | null;
  totalSessions: number;
  coveragePeriod: CoveragePeriod;
}

export function computeStandoutMoments(inputs: HighlightInputs): StandoutMoment[] {
  const moments: StandoutMoment[] = [];
  const { dailyActivity, monthlyActivity, mostActiveWorkspace, coveragePeriod } = inputs;

  if (dailyActivity.length > 0) {
    const peakEventDay = [...dailyActivity].sort(
      (a, b) => b.events - a.events || b.sessions - a.sessions
    )[0]!;
    moments.push({
      id: "peak-day-events",
      kind: "peak_day",
      title: "Most Active Day",
      headlineValue: peakEventDay.date,
      detail: `${formatNumber(peakEventDay.events)} recorded steps across ${peakEventDay.sessions} session${peakEventDay.sessions === 1 ? "" : "s"}.`,
      provenance: {
        status: "derived",
        unit: "events/day",
        sourceFields: ["dailyActivity"],
        definition: `Calendar date in ${coveragePeriod.timezone} with the highest recorded step count.`,
        coveragePeriod
      }
    });

    const peakSessionsDay = [...dailyActivity].sort(
      (a, b) => b.sessions - a.sessions || b.events - a.events
    )[0]!;
    if (peakSessionsDay.sessions >= 2 && peakSessionsDay.date !== peakEventDay.date) {
      moments.push({
        id: "peak-session-day",
        kind: "peak_session_day",
        title: "Biggest Multi-Session Sprint",
        headlineValue: `${peakSessionsDay.sessions} sessions`,
        detail: `Launched ${peakSessionsDay.sessions} separate sessions on ${peakSessionsDay.date}.`,
        provenance: {
          status: "derived",
          unit: "sessions/day",
          sourceFields: ["dailyActivity"],
          definition: `Calendar date in ${coveragePeriod.timezone} with the most unique sessions.`,
          coveragePeriod
        }
      });
    }
  }

  if (monthlyActivity.length >= 2) {
    const peakMonth = [...monthlyActivity].sort(
      (a, b) => b.events - a.events || b.sessions - a.sessions
    )[0]!;
    moments.push({
      id: "biggest-month",
      kind: "peak_month",
      title: "Peak Momentum Month",
      headlineValue: peakMonth.label,
      detail: `${formatNumber(peakMonth.sessions)} sessions and ${formatNumber(peakMonth.events)} total steps.`,
      provenance: {
        status: "derived",
        unit: "month",
        sourceFields: ["monthlyActivity"],
        definition: "Calendar month with the highest total recorded steps.",
        coveragePeriod
      }
    });

    // Check notable activity shift between first and second half of active months
    const sortedChrono = [...monthlyActivity].sort((a, b) => a.month.localeCompare(b.month));
    const mid = Math.floor(sortedChrono.length / 2);
    const firstHalfAvg =
      sortedChrono.slice(0, mid).reduce((s, m) => s + m.sessions, 0) / Math.max(1, mid);
    const secondHalfAvg =
      sortedChrono.slice(mid).reduce((s, m) => s + m.sessions, 0) /
      Math.max(1, sortedChrono.length - mid);

    if (firstHalfAvg >= 1 && secondHalfAvg / firstHalfAvg >= 1.4) {
      const ratio = (secondHalfAvg / firstHalfAvg).toFixed(1);
      moments.push({
        id: "activity-surge",
        kind: "activity_shift",
        title: "Second-Half Acceleration",
        headlineValue: `${ratio}× pace`,
        detail: `Session volume averaged ${secondHalfAvg.toFixed(1)}/month in later months vs ${firstHalfAvg.toFixed(1)}/month earlier.`,
        provenance: {
          status: "derived",
          unit: "ratio",
          sourceFields: ["monthlyActivity"],
          definition: "Ratio of mean monthly sessions in the second half vs first half of active months.",
          coveragePeriod
        }
      });
    }
  }

  if (mostActiveWorkspace && inputs.totalSessions >= 3) {
    moments.push({
      id: "top-workspace-moment",
      kind: "top_workspace",
      title: "Home Base Workspace",
      headlineValue: mostActiveWorkspace.label,
      detail: `Anchored ${mostActiveWorkspace.sessions} sessions (${mostActiveWorkspace.sharePercent}% of identified project work).`,
      provenance: {
        status: "derived",
        unit: "sessions",
        sourceFields: ["workspaces.mostActiveWorkspace"],
        definition: "Workspace with the highest session share in the selected period.",
        coveragePeriod
      }
    });
  }

  return moments.slice(0, 4);
}
