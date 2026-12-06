import {
  formatNumber,
  formatPercent,
  resolveWorkspaceName,
  type WorkspaceActivityItem
} from "@agy-wrapped/shared";
import type { UserPrivacySettings } from "../types.js";

const WORKSPACE_COLORS = ["#00E599", "#3B82F6", "#FFB800", "#FF4D6D", "#8B5CF6", "#06B6D4"];

interface WorkspaceChartProps {
  items: WorkspaceActivityItem[];
  privacy: UserPrivacySettings;
}

export function WorkspaceChart({ items, privacy }: WorkspaceChartProps) {
  return (
    <div className="space-y-4">
      {items.slice(0, 6).map((ws, idx) => {
        const displayLabel = resolveWorkspaceName(
          ws.workspaceId,
          ws.label,
          ws.anonymizedLabel,
          {
            hideWorkspaceNames: privacy.hideWorkspaceNames,
            hideSessionTitles: privacy.hideSessionTitles,
            workspaceAliases: privacy.workspaceAliases
          }
        );
        const color = WORKSPACE_COLORS[idx % WORKSPACE_COLORS.length];

        return (
          <div key={ws.workspaceId} className="space-y-1.5">
            <div className="flex items-center justify-between gap-3 text-sm">
              <div className="flex items-center gap-2.5 min-w-0">
                <span
                  className="font-mono-tabular text-[11px] font-bold px-1.5 py-0.5 text-[#090A0E]"
                  style={{ backgroundColor: color }}
                >
                  0{idx + 1}
                </span>
                <span className="font-bold text-[#F7F8FB] truncate">{displayLabel}</span>
              </div>
              <div className="shrink-0 font-mono-tabular text-xs text-[#A1A9BD]">
                <span className="text-[#F7F8FB] font-bold mr-2">
                  {formatNumber(ws.sessions)} sessions
                </span>
                <span>{formatPercent(ws.sharePercent)}</span>
              </div>
            </div>
            <div className="h-3 w-full bg-[#171A24] border border-[#272B38] overflow-hidden">
              <div
                className="h-full"
                style={{
                  width: `${Math.max(4, ws.sharePercent)}%`,
                  backgroundColor: color
                }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
