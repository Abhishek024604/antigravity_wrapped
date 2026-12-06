import { X, Info } from "lucide-react";
import {
  formatMetricCoverageBadge,
  formatShortDateRange,
  type MetricProvenance,
  type WrappedReport
} from "@agy-wrapped/shared";
import { ProvenanceBadge } from "./ProvenanceBadge.js";

interface ProvenanceModalProps {
  open: boolean;
  onClose: () => void;
  report: WrappedReport;
}

export function ProvenanceModal({ open, onClose, report }: ProvenanceModalProps) {
  if (!open) return null;

  const entries: Array<{ title: string; provenance: MetricProvenance }> = [
    { title: "Total Sessions", provenance: report.summary.totalSessions.provenance },
    { title: "Active Days", provenance: report.summary.activeDays.provenance },
    { title: "Total Recorded Tokens", provenance: report.summary.tokens.totalRecordedTokens.provenance },
    { title: "Longest Streak", provenance: report.rhythm.longestStreak.provenance },
    { title: "Model Mix (Requests)", provenance: report.models.byRequests.provenance },
    { title: "Model Mix (Tokens)", provenance: report.models.byTokens.provenance },
    { title: "Workspaces", provenance: report.workspaces.distinctWorkspaces.provenance },
    { title: "Longest Session (Elapsed)", provenance: report.longestSession.byElapsedTime.provenance },
    { title: "Task Categories", provenance: report.taskCategories.categories.provenance },
    { title: "Developer Archetype", provenance: report.archetype.archetype.provenance }
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#050608]/85 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Metric definitions and data provenance"
    >
      <div className="w-full max-w-2xl max-h-[85vh] overflow-y-auto rounded-[2px] border-2 border-[#272B38] bg-[#11131A] p-6 space-y-5">
        <div className="flex items-center justify-between border-b-2 border-[#272B38] pb-4">
          <div className="flex items-center gap-2.5">
            <span className="w-7 h-7 bg-[#3B82F6] text-[#090A0E] flex items-center justify-center rounded-[2px]">
              <Info className="w-4 h-4" />
            </span>
            <h2 className="text-lg font-bold uppercase tracking-tight text-[#F7F8FB]">
              Metric Provenance &amp; Definitions
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-[2px] border border-[#272B38] bg-[#171A24] p-1.5 text-[#A1A9BD] hover:bg-[#F7F8FB] hover:text-[#090A0E] cursor-pointer"
            aria-label="Close provenance modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="rounded-[2px] border-l-4 border-[#3B82F6] bg-[#171A24] p-4 text-xs text-[#A1A9BD] space-y-1.5">
          <p className="text-[#F7F8FB] font-bold uppercase tracking-wider">Deduplication &amp; Observed Window</p>
          <p>{report.deduplication.rule}</p>
          <p className="font-mono-tabular text-[#00E599]">
            Raw sessions: {report.deduplication.rawSessions} → Unique sessions:{" "}
            {report.deduplication.uniqueSessions} ({report.deduplication.duplicatesCollapsed}{" "}
            collapsed)
          </p>
          <p className="font-mono-tabular text-[#F7F8FB]">
            Observed transcript window:{" "}
            {formatShortDateRange(
              report.observedCoverage.earliestDate,
              report.observedCoverage.latestDate
            ) ?? "None"}{" "}
            ({report.observedCoverage.activeSpanDays} calendar days)
            {report.observedCoverage.unsupportedStoreCount > 0
              ? ` · ${report.observedCoverage.unsupportedStoreCount} unsupported binary/SQLite store(s) detected and skipped`
              : ""}
          </p>
        </div>

        <div className="space-y-2.5">
          {entries.map((e) => {
            const covBadge = formatMetricCoverageBadge(e.provenance);
            return (
              <div
                key={e.title}
                className="rounded-[2px] border border-[#272B38] bg-[#171A24] p-4 space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-bold text-[#F7F8FB]">{e.title}</span>
                  <div className="flex flex-wrap items-center gap-2">
                    {covBadge && (
                      <span className="rounded-[2px] bg-[#272B38] px-2 py-0.5 text-[10px] font-bold font-mono-tabular text-[#FFB800]">
                        {covBadge}
                      </span>
                    )}
                    <ProvenanceBadge provenance={e.provenance} />
                  </div>
                </div>
                <p className="text-xs text-[#F7F8FB]/90">{e.provenance.definition}</p>
                <p className="text-[11px] font-mono-tabular text-[#6C7489]">
                  Fields: {e.provenance.sourceFields.join(", ")} · Requested filter:{" "}
                  {e.provenance.coveragePeriod.from} to {e.provenance.coveragePeriod.to} (
                  {e.provenance.coveragePeriod.timezone})
                </p>
                {e.provenance.notes && (
                  <p className="text-[11px] font-medium text-[#FFB800]">{e.provenance.notes}</p>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
