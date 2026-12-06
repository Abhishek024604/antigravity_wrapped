import { useState } from "react";
import {
  ArrowRight,
  Clock,
  Cpu,
  Flame,
  FolderGit2,
  Layers,
  Sparkles,
  Terminal,
  Trophy
} from "lucide-react";
import {
  formatCompactNumber,
  formatDurationMs,
  formatMetricCoverageBadge,
  formatNumber,
  formatPercent,
  formatShortDateRange,
  formatSourceLabel,
  resolveWorkspaceName,
  type MetricWithProvenance,
  type WrappedReport
} from "@agy-wrapped/shared";
import { ActivityHeatmap } from "../charts/ActivityHeatmap.js";
import { CategoryChart } from "../charts/CategoryChart.js";
import { HourlyChart } from "../charts/HourlyChart.js";
import { ModelCharts } from "../charts/ModelCharts.js";
import { WorkspaceChart } from "../charts/WorkspaceChart.js";
import { ProvenanceBadge } from "../components/ProvenanceBadge.js";
import type { UserPrivacySettings } from "../types.js";
import { ShareCardStudio } from "./ShareCardStudio.js";

function MetricTile({
  label,
  metric,
  formatter = formatNumber,
  solidColor = "#00E599",
  solidHero = false,
  sublabel
}: {
  label: string;
  metric: MetricWithProvenance<number>;
  formatter?: (n: number) => string;
  solidColor?: string;
  solidHero?: boolean;
  sublabel?: string;
}) {
  const unavailable = metric.value === null || metric.provenance.status === "unavailable";

  if (solidHero && !unavailable) {
    return (
      <div
        className="rounded-[2px] border-2 p-5 flex flex-col justify-between gap-3 text-[#090A0E]"
        style={{ backgroundColor: solidColor, borderColor: solidColor }}
      >
        <div className="flex items-start justify-between gap-2">
          <span className="text-xs font-extrabold uppercase tracking-wider text-[#090A0E]">
            {label}
          </span>
          <span className="rounded-[2px] bg-[#090A0E] text-[#F7F8FB] px-2 py-0.5 text-[10px] font-bold font-mono-tabular uppercase tracking-wider">
            {metric.provenance.status}
          </span>
        </div>
        <div>
          <div className="text-4xl sm:text-5xl font-black tracking-tight font-mono-tabular text-[#090A0E]">
            {formatter(metric.value!)}
          </div>
          {(sublabel || metric.provenance.notes) && (
            <p className="mt-1.5 text-xs font-semibold text-[#090A0E]/80">
              {sublabel ?? metric.provenance.notes}
            </p>
          )}
        </div>
      </div>
    );
  }

  return (
    <div
      className="rounded-[2px] border border-[#272B38] border-t-4 bg-[#11131A] p-5 flex flex-col justify-between gap-3"
      style={{ borderTopColor: solidColor }}
    >
      <div className="flex items-start justify-between gap-2">
        <span className="text-xs font-bold uppercase tracking-wider text-[#A1A9BD]">
          {label}
        </span>
        <ProvenanceBadge provenance={metric.provenance} compact />
      </div>
      <div>
        <div
          className={`text-4xl sm:text-5xl font-black tracking-tight font-mono-tabular ${
            unavailable ? "text-[#6C7489] text-2xl sm:text-3xl" : "text-[#F7F8FB]"
          }`}
        >
          {unavailable ? "Unavailable" : formatter(metric.value!)}
        </div>
        {(sublabel || metric.provenance.notes) && (
          <p className="mt-1.5 text-xs text-[#A1A9BD]">
            {sublabel ?? metric.provenance.notes}
          </p>
        )}
      </div>
    </div>
  );
}

export interface StoryCardProps {
  cardIndex: number;
  report: WrappedReport;
  privacy: UserPrivacySettings;
  onStart?: () => void;
  onOpenProvenance: () => void;
}

export function StoryCardView({
  cardIndex,
  report,
  privacy,
  onStart,
  onOpenProvenance
}: StoryCardProps) {
  const [modelMode, setModelMode] = useState<"requests" | "tokens">("requests");

  switch (cardIndex) {
    case 0:
      return (
        <div className="sharp-grid-bg rounded-[2px] border-2 border-[#272B38] bg-[#0B0C11] min-h-[540px] flex flex-col justify-between overflow-hidden">
          {/* Top solid multi-color brand bar */}
          <div className="grid grid-cols-5 h-2.5 w-full">
            <div className="bg-[#00E599]" />
            <div className="bg-[#3B82F6]" />
            <div className="bg-[#FFB800]" />
            <div className="bg-[#FF4D6D]" />
            <div className="bg-[#8B5CF6]" />
          </div>

          <div className="p-7 sm:p-12 md:p-14 flex-1 flex flex-col justify-between gap-10">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="inline-flex items-center gap-2 rounded-[2px] bg-[#00E599] px-3.5 py-1.5 text-xs font-extrabold font-mono-tabular uppercase tracking-[0.18em] text-[#090A0E]">
                <Terminal className="w-3.5 h-3.5" />
                Antigravity Wrapped · {report.period.label}
              </span>
              {report.isDemo && (
                <span className="rounded-[2px] bg-[#FFB800] px-3 py-1 text-xs font-extrabold font-mono-tabular uppercase tracking-wider text-[#090A0E]">
                  Synthetic Demo Dataset
                </span>
              )}
            </div>

            <div className="space-y-5 max-w-3xl">
              <h1 className="text-4xl sm:text-6xl md:text-7xl font-black tracking-tight leading-[1.02] text-[#F7F8FB]">
                Your year, powered by agents.
              </h1>
              <p className="text-base sm:text-xl text-[#A1A9BD] leading-relaxed max-w-2xl">
                A private, local-first recap of your {report.period.label} work across{" "}
                <span className="text-[#F7F8FB] font-bold">
                  {report.sourcesDetected.length > 0
                    ? report.sourcesDetected.map((s) => formatSourceLabel(s.source)).join(", ")
                    : "Antigravity"}
                </span>
                . Extracted read-only on your machine.
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-5 pt-6 border-t-2 border-[#272B38]">
              <div className="flex flex-wrap gap-3 text-xs font-mono-tabular">
                <div className="rounded-[2px] border border-[#272B38] bg-[#11131A] px-3.5 py-2">
                  <span className="block text-[10px] font-bold text-[#6C7489]">COVERED WINDOW</span>
                  <span className="text-[#F7F8FB] font-bold">
                    {formatShortDateRange(
                      report.observedCoverage.earliestDate,
                      report.observedCoverage.latestDate
                    ) ?? report.period.label}
                  </span>
                </div>
                <div className="rounded-[2px] border border-[#272B38] bg-[#11131A] px-3.5 py-2">
                  <span className="block text-[10px] font-bold text-[#6C7489]">TIMEZONE</span>
                  <span className="text-[#F7F8FB] font-bold">{report.period.timezone}</span>
                </div>
                <div className="rounded-[2px] border border-[#272B38] bg-[#11131A] px-3.5 py-2">
                  <span className="block text-[10px] font-bold text-[#6C7489]">SESSIONS</span>
                  <span className="text-[#00E599] font-bold">
                    {report.deduplication.uniqueSessions} unique ({report.deduplication.duplicatesCollapsed} deduped)
                  </span>
                </div>
              </div>

              {onStart && (
                <button
                  type="button"
                  onClick={onStart}
                  className="inline-flex items-center gap-2.5 rounded-[2px] bg-[#00E599] hover:bg-[#33ECB0] px-6 py-3.5 text-sm font-black uppercase tracking-wider text-[#090A0E] transition cursor-pointer"
                >
                  Explore your {report.period.label}
                  <ArrowRight className="w-4 h-4" />
                </button>
              )}
            </div>
            {report.observedCoverage.unsupportedStoreCount > 0 && (
              <div className="rounded-[2px] border-l-4 border-[#FFB800] bg-[#11131A] px-4 py-2.5 text-xs text-[#A1A9BD]">
                <strong className="text-[#FFB800]">Coverage note:</strong>{" "}
                {report.observedCoverage.unsupportedStoreCount} older binary/SQLite store(s) detected on disk are skipped; metrics reflect readable transcript logs across{" "}
                <span className="font-mono-tabular text-[#F7F8FB]">
                  {formatShortDateRange(
                    report.observedCoverage.earliestDate,
                    report.observedCoverage.latestDate
                  ) ?? report.period.label}
                </span>
                .
              </div>
            )}
          </div>
        </div>
      );

    case 1: {
      const observedWindow = formatShortDateRange(
        report.observedCoverage.earliestDate,
        report.observedCoverage.latestDate
      );
      const tokenCoverage = formatMetricCoverageBadge(
        report.summary.tokens.totalRecordedTokens.provenance
      );
      return (
        <div className="space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-4 border-b-2 border-[#272B38] pb-4">
            <div className="space-y-2">
              <span className="inline-block rounded-[2px] bg-[#3B82F6] px-2.5 py-1 font-mono-tabular text-[11px] font-extrabold uppercase tracking-[0.18em] text-[#090A0E]">
                Card 02 · Scale
              </span>
              <h2 className="text-3xl sm:text-4xl font-black tracking-tight text-[#F7F8FB]">
                Your year in numbers
              </h2>
              {observedWindow && (
                <p className="text-xs font-mono-tabular text-[#A1A9BD]">
                  Covered transcript window:{" "}
                  <span className="text-[#F7F8FB] font-bold">{observedWindow}</span> (
                  {report.observedCoverage.activeSpanDays}-day span · {report.period.timezone})
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={onOpenProvenance}
              className="rounded-[2px] border border-[#3A4054] bg-[#171A24] px-3 py-1.5 text-xs font-bold font-mono-tabular text-[#3B82F6] hover:bg-[#3B82F6] hover:text-[#090A0E] transition cursor-pointer"
            >
              Inspect provenance →
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <MetricTile
              label="Total Sessions"
              metric={report.summary.totalSessions}
              solidColor="#00E599"
              solidHero
              sublabel={
                observedWindow
                  ? `${observedWindow} · ${report.deduplication.duplicatesCollapsed} deduped`
                  : "Deduplicated conversations"
              }
            />
            <MetricTile
              label="Active Days"
              metric={report.summary.activeDays}
              solidColor="#3B82F6"
              sublabel={`In ${report.period.timezone}`}
            />
            <MetricTile
              label="Recorded Steps"
              metric={report.summary.totalSteps}
              formatter={formatCompactNumber}
              solidColor="#8B5CF6"
              sublabel={`${formatNumber(report.summary.userPrompts.value ?? 0)} prompts · ${formatNumber(report.summary.modelResponses.value ?? 0)} model turns`}
            />
            <MetricTile
              label="Tool Invocations"
              metric={report.summary.toolInvocations}
              formatter={formatCompactNumber}
              solidColor="#06B6D4"
              sublabel="Recorded agent tool calls"
            />
            <MetricTile
              label="Total Recorded Tokens"
              metric={report.summary.tokens.totalRecordedTokens}
              formatter={formatCompactNumber}
              solidColor="#FFB800"
              sublabel={tokenCoverage ?? "Across all recorded sessions"}
            />
            <div className="rounded-[2px] border border-[#272B38] border-t-4 border-t-[#FF4D6D] bg-[#11131A] p-5 space-y-3 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono-tabular font-bold uppercase tracking-wider text-[#F7F8FB]">
                  Token Breakdown
                </span>
                {tokenCoverage && (
                  <span className="rounded-[2px] bg-[#272B38] px-1.5 py-0.5 font-mono-tabular text-[10px] font-bold text-[#FFB800]">
                    {report.summary.tokens.totalRecordedTokens.provenance.measuredSessions}/
                    {report.summary.tokens.totalRecordedTokens.provenance.totalSessions}
                  </span>
                )}
              </div>
              <div className="space-y-2 font-mono-tabular text-[#F7F8FB]">
                <div className="flex justify-between border-b border-[#272B38] pb-1">
                  <span className="text-[#A1A9BD]">Input tokens</span>
                  <span className="font-bold">
                    {report.summary.tokens.inputTokens.value !== null
                      ? formatCompactNumber(report.summary.tokens.inputTokens.value)
                      : "Unavailable"}
                  </span>
                </div>
                <div className="flex justify-between border-b border-[#272B38] pb-1">
                  <span className="text-[#A1A9BD]">Cached read</span>
                  <span className="font-bold">
                    {report.summary.tokens.cachedTokens.value !== null
                      ? formatCompactNumber(report.summary.tokens.cachedTokens.value)
                      : "Unavailable"}
                  </span>
                </div>
                <div className="flex justify-between border-b border-[#272B38] pb-1">
                  <span className="text-[#A1A9BD]">Output tokens</span>
                  <span className="font-bold">
                    {report.summary.tokens.outputTokens.value !== null
                      ? formatCompactNumber(report.summary.tokens.outputTokens.value)
                      : "Unavailable"}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#A1A9BD]">Reasoning</span>
                  <span className="font-bold">
                    {report.summary.tokens.reasoningTokens.value !== null
                      ? formatCompactNumber(report.summary.tokens.reasoningTokens.value)
                      : "Not reported"}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      );
    }

    case 2: {
      const streak = report.rhythm.longestStreak.value;
      const topMonth = report.rhythm.mostActiveMonth.value;
      const topWeekday = report.rhythm.mostActiveWeekday.value;
      return (
        <div className="space-y-6">
          <div className="space-y-2 border-b-2 border-[#272B38] pb-4">
            <span className="inline-block rounded-[2px] bg-[#00E599] px-2.5 py-1 font-mono-tabular text-[11px] font-extrabold uppercase tracking-[0.18em] text-[#090A0E]">
              Card 03 · Cadence
            </span>
            <h2 className="text-3xl sm:text-4xl font-black tracking-tight text-[#F7F8FB]">
              Your AI work rhythm
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="rounded-[2px] border-2 border-[#FFB800] bg-[#FFB800] p-5 space-y-2 text-[#090A0E]">
              <div className="flex items-center justify-between text-xs font-extrabold font-mono-tabular uppercase">
                <span className="inline-flex items-center gap-1.5">
                  <Flame className="w-4 h-4" /> Longest Streak
                </span>
                <span className="bg-[#090A0E] text-[#F7F8FB] px-1.5 py-0.5 text-[10px]">
                  {report.rhythm.longestStreak.provenance.status}
                </span>
              </div>
              <div className="text-4xl font-black font-mono-tabular">
                {streak ? `${streak.days} DAYS` : "Unavailable"}
              </div>
              <p className="text-xs font-semibold text-[#090A0E]/85">
                {streak
                  ? `${streak.startDate} → ${streak.endDate} (${report.period.timezone})`
                  : "No active streak recorded"}
              </p>
            </div>

            <div className="rounded-[2px] border-2 border-[#00E599] bg-[#00E599] p-5 space-y-2 text-[#090A0E]">
              <span className="text-xs font-extrabold font-mono-tabular uppercase">
                Most Active Month
              </span>
              <div className="text-3xl font-black">
                {topMonth ? topMonth.label : "Unavailable"}
              </div>
              <p className="text-xs font-semibold text-[#090A0E]/85">
                {topMonth
                  ? `${formatNumber(topMonth.sessions)} sessions · ${formatNumber(topMonth.events)} steps`
                  : "No monthly activity"}
              </p>
            </div>

            <div className="rounded-[2px] border-2 border-[#3B82F6] bg-[#3B82F6] p-5 space-y-2 text-[#090A0E]">
              <span className="text-xs font-extrabold font-mono-tabular uppercase">
                Peak Weekday
              </span>
              <div className="text-3xl font-black">
                {topWeekday ? topWeekday.label : "Unavailable"}
              </div>
              <p className="text-xs font-semibold text-[#090A0E]/85">
                {topWeekday
                  ? `${formatNumber(topWeekday.events)} steps across ${topWeekday.sessions} sessions`
                  : "No weekday activity"}
              </p>
            </div>
          </div>

          <div className="rounded-[2px] border border-[#272B38] bg-[#11131A] p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold font-mono-tabular uppercase tracking-wider text-[#F7F8FB]">
              <span>Daily Activity Heatmap ({report.period.timezone})</span>
              {formatShortDateRange(
                report.observedCoverage.earliestDate,
                report.observedCoverage.latestDate
              ) && (
                <span className="text-[#00E599]">
                  Covered:{" "}
                  {formatShortDateRange(
                    report.observedCoverage.earliestDate,
                    report.observedCoverage.latestDate
                  )}
                </span>
              )}
            </div>
            <ActivityHeatmap
              dailyActivity={report.rhythm.dailyActivity}
              year={report.period.year}
            />
          </div>

          <div className="rounded-[2px] border border-[#272B38] bg-[#11131A] p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold font-mono-tabular uppercase tracking-wider text-[#F7F8FB]">
                Time-of-Day Distribution
              </span>
              <ProvenanceBadge provenance={report.rhythm.hourlyActivity.provenance} compact />
            </div>
            <HourlyChart
              data={report.rhythm.hourlyActivity.value}
              unavailableReason={report.rhythm.hourlyActivity.provenance.notes}
            />
          </div>
        </div>
      );
    }

    case 3: {
      const topReq = report.models.topModelByRequests.value;
      const topTok = report.models.topModelByTokens.value;
      const activeTop = modelMode === "requests" ? topReq : topTok;
      const activeProv =
        modelMode === "requests"
          ? report.models.byRequests.provenance
          : report.models.byTokens.provenance;
      const modelCovBadge = formatMetricCoverageBadge(activeProv);
      return (
        <div className="space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-4 border-b-2 border-[#272B38] pb-4">
            <div className="space-y-2">
              <span className="inline-block rounded-[2px] bg-[#8B5CF6] px-2.5 py-1 font-mono-tabular text-[11px] font-extrabold uppercase tracking-[0.18em] text-[#090A0E]">
                Card 04 · Intelligence
              </span>
              <h2 className="text-3xl sm:text-4xl font-black tracking-tight text-[#F7F8FB]">
                Your model mix
              </h2>
            </div>

            <div
              className="inline-flex rounded-[2px] border border-[#272B38] bg-[#11131A] p-1 text-xs"
              role="group"
              aria-label="Model share denominator toggle"
            >
              <button
                type="button"
                onClick={() => setModelMode("requests")}
                className={`rounded-[2px] px-3 py-1.5 font-bold uppercase tracking-wider transition cursor-pointer ${
                  modelMode === "requests"
                    ? "bg-[#8B5CF6] text-[#090A0E]"
                    : "text-[#A1A9BD] hover:text-white"
                }`}
              >
                By Requests
              </button>
              <button
                type="button"
                onClick={() => setModelMode("tokens")}
                className={`rounded-[2px] px-3 py-1.5 font-bold uppercase tracking-wider transition cursor-pointer ${
                  modelMode === "tokens"
                    ? "bg-[#8B5CF6] text-[#090A0E]"
                    : "text-[#A1A9BD] hover:text-white"
                }`}
              >
                By Tokens
              </button>
            </div>
          </div>

          {modelCovBadge && (
            <div className="rounded-[2px] border-l-4 border-[#FFB800] bg-[#11131A] px-4 py-3 text-xs text-[#A1A9BD]">
              <strong className="text-[#FFB800]">Covered window:</strong>{" "}
              {activeProv.notes ?? `Model telemetry logged in ${modelCovBadge}.`}
            </div>
          )}

          <div className="rounded-[2px] border-2 border-[#8B5CF6] bg-[#8B5CF6] p-6 flex flex-wrap items-center justify-between gap-4 text-[#090A0E]">
            <div className="space-y-1">
              <span className="inline-flex items-center gap-1.5 text-xs font-extrabold font-mono-tabular uppercase">
                <Cpu className="w-4 h-4" />
                Top Model ({modelMode === "requests" ? "Requests" : "Total Tokens"})
              </span>
              <div className="text-3xl sm:text-4xl font-black">
                {activeTop ? activeTop.displayName : "Unavailable"}
              </div>
              <p className="text-xs font-semibold text-[#090A0E]/85">
                {modelMode === "requests" && topReq
                  ? `${formatPercent(topReq.sharePercent)} of recorded model requests`
                  : modelMode === "tokens" && topTok
                    ? `${formatPercent(topTok.sharePercent)} of recorded total tokens`
                    : "No model denominator available"}
              </p>
            </div>
            <div className="rounded-[2px] bg-[#090A0E] px-5 py-3 text-right text-[#F7F8FB]">
              <div className="text-[10px] font-bold font-mono-tabular uppercase text-[#A1A9BD]">
                Models Explored
              </div>
              <div className="text-4xl font-black font-mono-tabular text-[#8B5CF6]">
                {report.models.modelDiversityCount.value ?? "—"}
              </div>
            </div>
          </div>

          <div className="rounded-[2px] border border-[#272B38] bg-[#11131A] p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#A1A9BD]">
              <span>
                Denominator:{" "}
                <strong className="text-[#F7F8FB]">
                  {modelMode === "requests"
                    ? "Model response turns (never combined with tokens)"
                    : "Total recorded tokens (input + cached + output + reasoning)"}
                </strong>
              </span>
              <ProvenanceBadge
                provenance={
                  modelMode === "requests"
                    ? report.models.byRequests.provenance
                    : report.models.byTokens.provenance
                }
                compact
              />
            </div>

            <ModelCharts
              mode={modelMode}
              byRequests={report.models.byRequests.value}
              byTokens={report.models.byTokens.value}
            />
          </div>
        </div>
      );
    }

    case 4: {
      const dist = report.workspaces.distribution.value ?? [];
      const topWs = report.workspaces.mostActiveWorkspace.value;
      const wsCovBadge = formatMetricCoverageBadge(
        report.workspaces.distinctWorkspaces.provenance
      );
      const topWsName = topWs
        ? resolveWorkspaceName(topWs.workspaceId, topWs.label, topWs.anonymizedLabel, {
            hideWorkspaceNames: privacy.hideWorkspaceNames,
            hideSessionTitles: privacy.hideSessionTitles,
            workspaceAliases: privacy.workspaceAliases
          })
        : "Unavailable";

      return (
        <div className="space-y-6">
          <div className="space-y-2 border-b-2 border-[#272B38] pb-4">
            <span className="inline-block rounded-[2px] bg-[#06B6D4] px-2.5 py-1 font-mono-tabular text-[11px] font-extrabold uppercase tracking-[0.18em] text-[#090A0E]">
              Card 05 · Repositories
            </span>
            <h2 className="text-3xl sm:text-4xl font-black tracking-tight text-[#F7F8FB]">
              Your project universe
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <MetricTile
              label="Distinct Workspaces"
              metric={report.workspaces.distinctWorkspaces}
              solidColor="#06B6D4"
              solidHero
              sublabel={wsCovBadge ? `Inferred in ${wsCovBadge}` : "From recorded file paths"}
            />
            <div className="rounded-[2px] border-2 border-[#00E599] bg-[#11131A] p-5 space-y-2">
              <div className="flex items-center justify-between text-xs font-bold font-mono-tabular uppercase text-[#00E599]">
                <span className="inline-flex items-center gap-1.5">
                  <FolderGit2 className="w-4 h-4" /> Top Workspace
                </span>
                {privacy.hideWorkspaceNames && (
                  <span className="rounded-[2px] bg-[#00E599] text-[#090A0E] px-2 py-0.5 text-[10px] font-extrabold">
                    HIDDEN BY PRIVACY
                  </span>
                )}
              </div>
              <div className="text-3xl font-black text-[#F7F8FB] truncate">
                {topWsName}
              </div>
              <p className="text-xs text-[#A1A9BD]">
                {topWs
                  ? `${formatNumber(topWs.sessions)} sessions (${formatPercent(topWs.sharePercent)})`
                  : "No workspace identifiers inferred"}
              </p>
            </div>
          </div>

          <div className="rounded-[2px] border border-[#272B38] bg-[#11131A] p-6 space-y-4">
            <div className="flex items-center justify-between text-xs text-[#A1A9BD]">
              <span>
                {privacy.hideWorkspaceNames
                  ? "Workspace names are masked (toggle in Privacy & Scope to reveal or rename)"
                  : "Showing inferred project folder names"}
              </span>
              <ProvenanceBadge provenance={report.workspaces.distribution.provenance} compact />
            </div>
            {dist.length > 0 ? (
              <WorkspaceChart items={dist} privacy={privacy} />
            ) : (
              <p className="text-sm text-[#A1A9BD]">
                No workspace file paths were extracted from recorded tool calls.
              </p>
            )}
          </div>
        </div>
      );
    }

    case 5: {
      const byTime = report.longestSession.byElapsedTime.value;
      const bySteps = report.longestSession.byStepCount.value;

      const labelFor = (info: NonNullable<typeof byTime>) => {
        const wsText = info.workspaceId
          ? resolveWorkspaceName(
              info.workspaceId,
              info.workspaceLabel ?? "Project",
              info.workspaceAnonymizedLabel ?? "Project",
              {
                hideWorkspaceNames: privacy.hideWorkspaceNames,
                hideSessionTitles: privacy.hideSessionTitles,
                workspaceAliases: privacy.workspaceAliases
              }
            )
          : null;
        const name =
          !privacy.hideSessionTitles && info.title ? info.title : info.anonymizedTitle;
        return wsText ? `${name} · ${wsText}` : name;
      };

      return (
        <div className="space-y-6">
          <div className="space-y-2 border-b-2 border-[#272B38] pb-4">
            <span className="inline-block rounded-[2px] bg-[#FFB800] px-2.5 py-1 font-mono-tabular text-[11px] font-extrabold uppercase tracking-[0.18em] text-[#090A0E]">
              Card 06 · Deep Dive
            </span>
            <h2 className="text-3xl sm:text-4xl font-black tracking-tight text-[#F7F8FB]">
              Your longest session
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="rounded-[2px] border-2 border-[#FFB800] bg-[#FFB800] p-6 space-y-3 text-[#090A0E]">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-extrabold font-mono-tabular uppercase">
                  <Clock className="w-4 h-4" /> Longest Elapsed Span
                </span>
                <span className="bg-[#090A0E] text-[#F7F8FB] px-2 py-0.5 text-[10px] font-bold font-mono-tabular uppercase">
                  {report.longestSession.byElapsedTime.provenance.status}
                </span>
              </div>
              <div className="text-4xl sm:text-5xl font-black font-mono-tabular">
                {byTime?.elapsedMs ? formatDurationMs(byTime.elapsedMs) : "Unavailable"}
              </div>
              {byTime && (
                <div className="space-y-1 text-xs font-semibold">
                  <p>{labelFor(byTime)}</p>
                  <p className="font-mono-tabular opacity-80">
                    {byTime.steps} recorded steps · {formatSourceLabel(byTime.source)}
                  </p>
                </div>
              )}
            </div>

            <div className="rounded-[2px] border-2 border-[#FF4D6D] bg-[#FF4D6D] p-6 space-y-3 text-[#090A0E]">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-extrabold font-mono-tabular uppercase">
                  <Layers className="w-4 h-4" /> Most Recorded Steps
                </span>
                <span className="bg-[#090A0E] text-[#F7F8FB] px-2 py-0.5 text-[10px] font-bold font-mono-tabular uppercase">
                  {report.longestSession.byStepCount.provenance.status}
                </span>
              </div>
              <div className="text-4xl sm:text-5xl font-black font-mono-tabular">
                {bySteps ? `${formatNumber(bySteps.steps)} steps` : "Unavailable"}
              </div>
              {bySteps && (
                <div className="space-y-1 text-xs font-semibold">
                  <p>{labelFor(bySteps)}</p>
                  <p className="font-mono-tabular opacity-80">
                    {bySteps.elapsedMs
                      ? `${formatDurationMs(bySteps.elapsedMs)} elapsed · `
                      : ""}
                    {formatSourceLabel(bySteps.source)}
                  </p>
                </div>
              )}
            </div>
          </div>

          <div className="rounded-[2px] border-l-4 border-[#FFB800] bg-[#11131A] p-4 text-xs text-[#A1A9BD]">
            <strong className="text-[#F7F8FB]">Measurement note:</strong> Elapsed span is the
            difference between the first and last recorded event timestamp in a session. It does
            not assume continuous active work during gaps. Session titles remain hidden by default.
          </div>
        </div>
      );
    }

    case 6: {
      const cats = report.taskCategories.categories.value ?? [];
      return (
        <div className="space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-4 border-b-2 border-[#272B38] pb-4">
            <div className="space-y-2">
              <span className="inline-block rounded-[2px] bg-[#FF4D6D] px-2.5 py-1 font-mono-tabular text-[11px] font-extrabold uppercase tracking-[0.18em] text-[#090A0E]">
                Card 07 · Craft
              </span>
              <h2 className="text-3xl sm:text-4xl font-black tracking-tight text-[#F7F8FB]">
                What you worked on
              </h2>
            </div>
            <ProvenanceBadge provenance={report.taskCategories.categories.provenance} />
          </div>

          <div className="rounded-[2px] border border-[#272B38] bg-[#11131A] p-6">
            {cats.length > 0 ? (
              <CategoryChart categories={cats} />
            ) : (
              <p className="text-sm text-[#A1A9BD]">
                No sessions available to classify in this period.
              </p>
            )}
          </div>
        </div>
      );
    }

    case 7: {
      const arch = report.archetype.archetype.value;
      const archSolid = arch?.accentColor ?? "#00E599";
      return (
        <div className="space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-4 border-b-2 border-[#272B38] pb-4">
            <div className="space-y-2">
              <span
                className="inline-block rounded-[2px] px-2.5 py-1 font-mono-tabular text-[11px] font-extrabold uppercase tracking-[0.18em] text-[#090A0E]"
                style={{ backgroundColor: archSolid }}
              >
                Card 08 · Archetype
              </span>
              <h2 className="text-3xl sm:text-4xl font-black tracking-tight text-[#F7F8FB]">
                Your developer archetype
              </h2>
            </div>
            <ProvenanceBadge provenance={report.archetype.archetype.provenance} />
          </div>

          {arch ? (
            <div className="rounded-[2px] border-2 border-[#272B38] bg-[#11131A] overflow-hidden">
              <div
                className="p-8 sm:p-10 space-y-3 text-[#090A0E]"
                style={{ backgroundColor: archSolid }}
              >
                <div className="inline-flex items-center gap-2 rounded-[2px] bg-[#090A0E] px-3 py-1 text-[11px] font-bold font-mono-tabular uppercase tracking-wider text-[#F7F8FB]">
                  <Sparkles className="w-3.5 h-3.5" style={{ color: archSolid }} />
                  <span>Playful Activity Summary</span>
                </div>
                <h3 className="text-4xl sm:text-5xl font-black tracking-tight">
                  {arch.title}
                </h3>
                <p className="text-lg font-bold">{arch.subtitle}</p>
              </div>

              <div className="p-8 sm:p-10 space-y-6">
                <p className="text-sm sm:text-base text-[#A1A9BD] max-w-2xl leading-relaxed">
                  {arch.description}
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {arch.signals.map((sig) => (
                    <div
                      key={sig.label}
                      className="rounded-[2px] border border-[#272B38] border-l-4 bg-[#171A24] p-4"
                      style={{ borderLeftColor: archSolid }}
                    >
                      <div className="text-xs font-medium text-[#A1A9BD]">{sig.label}</div>
                      <div className="mt-1 text-2xl font-black font-mono-tabular text-[#F7F8FB]">
                        {sig.value}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="rounded-[2px] border border-[#272B38] bg-[#11131A] p-8 text-sm text-[#A1A9BD]">
              {report.archetype.archetype.provenance.notes ??
                "Not enough recorded activity to compute an archetype."}
            </div>
          )}
        </div>
      );
    }

    case 8: {
      const moments = report.standoutMoments.moments;
      const momentColors = ["#00E599", "#3B82F6", "#FFB800", "#FF4D6D"];
      return (
        <div className="space-y-6">
          <div className="space-y-2 border-b-2 border-[#272B38] pb-4">
            <span className="inline-block rounded-[2px] bg-[#FFB800] px-2.5 py-1 font-mono-tabular text-[11px] font-extrabold uppercase tracking-[0.18em] text-[#090A0E]">
              Card 09 · Highlights
            </span>
            <h2 className="text-3xl sm:text-4xl font-black tracking-tight text-[#F7F8FB]">
              Your standout moments
            </h2>
          </div>

          {moments.length === 0 ? (
            <div className="rounded-[2px] border border-[#272B38] bg-[#11131A] p-8 text-sm text-[#A1A9BD]">
              Not enough local history in this range to highlight standout days or shifts.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {moments.map((m, idx) => {
                const color = momentColors[idx % momentColors.length]!;
                const displayHeadline =
                  m.kind === "top_workspace" &&
                  report.workspaces.mostActiveWorkspace.value
                    ? resolveWorkspaceName(
                        report.workspaces.mostActiveWorkspace.value.workspaceId,
                        report.workspaces.mostActiveWorkspace.value.label,
                        report.workspaces.mostActiveWorkspace.value.anonymizedLabel,
                        {
                          hideWorkspaceNames: privacy.hideWorkspaceNames,
                          hideSessionTitles: privacy.hideSessionTitles,
                          workspaceAliases: privacy.workspaceAliases
                        }
                      )
                    : m.headlineValue;

                return (
                  <div
                    key={m.id}
                    className="rounded-[2px] border border-[#272B38] border-t-4 bg-[#11131A] p-6 space-y-3"
                    style={{ borderTopColor: color }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className="inline-flex items-center gap-1.5 text-xs font-extrabold font-mono-tabular uppercase"
                        style={{ color }}
                      >
                        <Trophy className="w-4 h-4" />
                        {m.title}
                      </span>
                      <ProvenanceBadge provenance={m.provenance} compact />
                    </div>
                    <div className="text-3xl font-black font-mono-tabular text-[#F7F8FB]">
                      {displayHeadline}
                    </div>
                    <p className="text-xs sm:text-sm text-[#A1A9BD]">{m.detail}</p>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      );
    }

    case 9:
    default:
      return <ShareCardStudio report={report} privacy={privacy} />;
  }
}
