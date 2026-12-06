import type { WrappedReport } from "./types.js";

export interface PrivacyOptions {
  hideWorkspaceNames: boolean;
  hideSessionTitles: boolean;
  workspaceAliases?: Record<string, string>;
}

export const DEFAULT_PUBLIC_PRIVACY: PrivacyOptions = {
  hideWorkspaceNames: false,
  hideSessionTitles: true
};

export function resolveWorkspaceName(
  workspaceId: string,
  label: string,
  anonymizedLabel: string,
  options: PrivacyOptions
): string {
  const custom = options.workspaceAliases?.[workspaceId]?.trim();
  if (custom) {
    return custom;
  }
  return options.hideWorkspaceNames ? anonymizedLabel : label;
}

export function sanitizeReportForPublicExport(
  report: WrappedReport,
  options: PrivacyOptions = DEFAULT_PUBLIC_PRIVACY
): WrappedReport {
  const clone: WrappedReport = JSON.parse(JSON.stringify(report));

  if (options.hideWorkspaceNames) {
    if (clone.workspaces.mostActiveWorkspace.value) {
      const w = clone.workspaces.mostActiveWorkspace.value;
      w.label = resolveWorkspaceName(w.workspaceId, w.label, w.anonymizedLabel, options);
    }
    if (clone.workspaces.distribution.value) {
      for (const w of clone.workspaces.distribution.value) {
        w.label = resolveWorkspaceName(w.workspaceId, w.label, w.anonymizedLabel, options);
      }
    }
    for (const w of clone.availableWorkspaces) {
      w.label = resolveWorkspaceName(w.workspaceId, w.label, w.anonymizedLabel, options);
    }
    clone.standoutMoments.moments = clone.standoutMoments.moments.map((m) =>
      m.kind === "top_workspace"
        ? {
            ...m,
            headlineValue:
              clone.workspaces.mostActiveWorkspace.value?.label ?? "Top Project",
            detail: m.detail.replace(/in\s+.+?\s+with/i, "with")
          }
        : m
    );
  }

  if (options.hideSessionTitles) {
    if (clone.longestSession.byElapsedTime.value) {
      delete clone.longestSession.byElapsedTime.value.title;
      if (options.hideWorkspaceNames) {
        clone.longestSession.byElapsedTime.value.workspaceLabel =
          clone.longestSession.byElapsedTime.value.workspaceAnonymizedLabel;
      }
    }
    if (clone.longestSession.byStepCount.value) {
      delete clone.longestSession.byStepCount.value.title;
      if (options.hideWorkspaceNames) {
        clone.longestSession.byStepCount.value.workspaceLabel =
          clone.longestSession.byStepCount.value.workspaceAnonymizedLabel;
      }
    }
  }

  return clone;
}
