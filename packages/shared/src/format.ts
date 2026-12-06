import type { MetricProvenance } from "./types.js";

export function formatShortDateRange(
  from: string | null | undefined,
  to: string | null | undefined
): string | null {
  if (!from || !to) return null;
  return from === to ? from : `${from} → ${to}`;
}

export function formatMetricCoverageBadge(provenance: MetricProvenance): string | null {
  if (
    provenance.measuredSessions !== undefined &&
    provenance.totalSessions !== undefined &&
    provenance.totalSessions > 0 &&
    provenance.measuredSessions < provenance.totalSessions
  ) {
    const span = formatShortDateRange(
      provenance.coverageRange?.from,
      provenance.coverageRange?.to
    );
    return span
      ? `${provenance.measuredSessions}/${provenance.totalSessions} sessions (${span})`
      : `${provenance.measuredSessions}/${provenance.totalSessions} sessions`;
  }
  return null;
}

export function formatNumber(value: number): string {
  return new Intl.NumberFormat("en-US").format(Math.round(value));
}

export function formatCompactNumber(value: number): string {
  if (Math.abs(value) < 1000) {
    return String(Math.round(value));
  }
  return new Intl.NumberFormat("en-US", {
    notation: "compact",
    maximumFractionDigits: 1
  }).format(value);
}

export function formatPercent(value: number, decimals = 1): string {
  return `${value.toFixed(decimals)}%`;
}

export function formatDurationMs(ms: number): string {
  if (!Number.isFinite(ms) || ms <= 0) {
    return "0m";
  }
  const totalSeconds = Math.floor(ms / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  if (hours > 0) {
    return minutes > 0 ? `${hours}h ${minutes}m` : `${hours}h`;
  }
  if (minutes > 0) {
    return seconds > 0 && minutes < 5 ? `${minutes}m ${seconds}s` : `${minutes}m`;
  }
  return `${seconds}s`;
}

export function formatModelDisplayName(rawModel: string): string {
  const cleaned = rawModel
    .trim()
    .replace(/^models\//i, "")
    .replace(/-/g, " ");
  return cleaned
    .split(/\s+/)
    .map((part) => {
      if (/^xhigh$/i.test(part)) return "(XHigh)";
      if (/^high$/i.test(part)) return "(High)";
      if (/^low$/i.test(part)) return "(Low)";
      if (/^\d+(\.\d+)?$/.test(part)) return part;
      return part.charAt(0).toUpperCase() + part.slice(1);
    })
    .join(" ");
}

export function formatSourceLabel(source: string): string {
  switch (source) {
    case "hub":
      return "Antigravity App";
    case "ide":
      return "Antigravity IDE";
    case "cli":
      return "Antigravity CLI";
    default:
      return "Antigravity";
  }
}
