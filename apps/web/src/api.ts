import type { CardId, ExportAspect, ExportFormat, WrappedReport } from "@agy-wrapped/shared";

export function readSessionToken(): string | null {
  const meta = document.querySelector('meta[name="agy-wrapped-token"]');
  const token = meta?.getAttribute("content")?.trim();
  return token ? token : null;
}

export interface FetchReportParams {
  excludeWorkspaces?: string[];
  from?: string;
  to?: string;
}

export async function fetchWrappedReport(
  params: FetchReportParams = {}
): Promise<WrappedReport> {
  const token = readSessionToken();
  const url = new URL("/api/report", window.location.origin);

  if (params.excludeWorkspaces && params.excludeWorkspaces.length > 0) {
    url.searchParams.set("excludeWorkspaces", params.excludeWorkspaces.join(","));
  }
  if (params.from) url.searchParams.set("from", params.from);
  if (params.to) url.searchParams.set("to", params.to);

  const res = await fetch(url.toString(), {
    headers: token ? { "X-Agy-Wrapped-Token": token } : {}
  });

  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(body.error ?? `Failed to load Wrapped report (${res.status})`);
  }

  return (await res.json()) as WrappedReport;
}

export interface ExportValidationPayload {
  cardId: CardId | "all";
  format: ExportFormat;
  aspect: ExportAspect;
  publicSafe: boolean;
  hideWorkspaceNames: boolean;
  hideSessionTitles: boolean;
  includeAttribution: boolean;
  workspaceAliases?: Record<string, string>;
}

export async function requestValidatedExport(
  payload: ExportValidationPayload
): Promise<{ ok: boolean; report: WrappedReport }> {
  const token = readSessionToken();
  const res = await fetch("/api/export", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { "X-Agy-Wrapped-Token": token } : {})
    },
    body: JSON.stringify(payload)
  });

  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(body.error ?? `Export validation failed (${res.status})`);
  }

  return (await res.json()) as { ok: boolean; report: WrappedReport };
}
