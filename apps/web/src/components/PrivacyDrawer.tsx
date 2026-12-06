import { X, ShieldCheck, Eye, EyeOff, RotateCcw } from "lucide-react";
import type { WrappedReport } from "@agy-wrapped/shared";
import type { UserPrivacySettings } from "../types.js";

interface PrivacyDrawerProps {
  open: boolean;
  onClose: () => void;
  report: WrappedReport;
  settings: UserPrivacySettings;
  onChangeSettings: (next: UserPrivacySettings) => void;
  onApplyFilters: (excludedIds: string[], from: string, to: string) => void;
}

export function PrivacyDrawer({
  open,
  onClose,
  report,
  settings,
  onChangeSettings,
  onApplyFilters
}: PrivacyDrawerProps) {
  if (!open) return null;

  const toggleWorkspaceExclusion = (id: string) => {
    const exists = settings.excludedWorkspaceIds.includes(id);
    const next = exists
      ? settings.excludedWorkspaceIds.filter((x) => x !== id)
      : [...settings.excludedWorkspaceIds, id];
    onChangeSettings({ ...settings, excludedWorkspaceIds: next });
    onApplyFilters(next, settings.customFrom, settings.customTo);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#050608]/85"
      role="dialog"
      aria-modal="true"
      aria-label="Privacy and filtering controls"
    >
      <div className="w-full max-w-md h-full overflow-y-auto bg-[#11131A] border-l-2 border-[#272B38] p-6 space-y-6">
        <div className="flex items-center justify-between border-b-2 border-[#272B38] pb-4">
          <div className="flex items-center gap-2.5">
            <span className="w-7 h-7 bg-[#00E599] text-[#090A0E] flex items-center justify-center rounded-[2px]">
              <ShieldCheck className="w-4 h-4" />
            </span>
            <h2 className="text-lg font-bold tracking-tight text-[#F7F8FB] uppercase">
              Privacy &amp; Scope
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-[2px] border border-[#272B38] bg-[#171A24] p-1.5 text-[#A1A9BD] hover:bg-[#F7F8FB] hover:text-[#090A0E] transition cursor-pointer"
            aria-label="Close privacy controls"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="rounded-[2px] border-l-4 border-[#00E599] bg-[#171A24] p-3.5 text-xs text-[#F7F8FB] leading-relaxed">
          All extraction and analytics run locally on <span className="font-mono-tabular text-[#00E599]">127.0.0.1</span>. Raw conversation text is never stored in this report.
        </div>

        <div className="space-y-3">
          <h3 className="text-[11px] font-bold font-mono-tabular uppercase tracking-[0.18em] text-[#A1A9BD]">
            Label Visibility
          </h3>

          <label className="flex items-center justify-between gap-3 rounded-[2px] border border-[#272B38] bg-[#171A24] p-3.5 cursor-pointer hover:border-[#3A4054]">
            <div className="flex items-center gap-2.5">
              {settings.hideWorkspaceNames ? (
                <EyeOff className="w-4 h-4 text-[#00E599]" />
              ) : (
                <Eye className="w-4 h-4 text-[#FFB800]" />
              )}
              <div>
                <p className="text-sm font-semibold text-[#F7F8FB]">Hide workspace names</p>
                <p className="text-xs text-[#A1A9BD]">Show Project A, Project B… instead</p>
              </div>
            </div>
            <input
              type="checkbox"
              checked={settings.hideWorkspaceNames}
              onChange={(e) =>
                onChangeSettings({ ...settings, hideWorkspaceNames: e.target.checked })
              }
              className="h-4 w-4 accent-[#00E599]"
            />
          </label>

          <label className="flex items-center justify-between gap-3 rounded-[2px] border border-[#272B38] bg-[#171A24] p-3.5 cursor-pointer hover:border-[#3A4054]">
            <div>
              <p className="text-sm font-semibold text-[#F7F8FB]">Hide session titles</p>
              <p className="text-xs text-[#A1A9BD]">Anonymize session labels by default</p>
            </div>
            <input
              type="checkbox"
              checked={settings.hideSessionTitles}
              onChange={(e) =>
                onChangeSettings({ ...settings, hideSessionTitles: e.target.checked })
              }
              className="h-4 w-4 accent-[#00E599]"
            />
          </label>
        </div>

        <div className="space-y-3">
          <h3 className="text-[11px] font-bold font-mono-tabular uppercase tracking-[0.18em] text-[#A1A9BD]">
            Date Window ({report.period.timezone})
          </h3>
          <div className="grid grid-cols-2 gap-3">
            <label className="space-y-1 text-xs text-[#A1A9BD]">
              <span>From</span>
              <input
                type="date"
                value={settings.customFrom}
                onChange={(e) =>
                  onChangeSettings({ ...settings, customFrom: e.target.value })
                }
                className="w-full rounded-[2px] border border-[#272B38] bg-[#090A0E] px-2.5 py-2 text-xs text-[#F7F8FB] font-mono-tabular"
              />
            </label>
            <label className="space-y-1 text-xs text-[#A1A9BD]">
              <span>To</span>
              <input
                type="date"
                value={settings.customTo}
                onChange={(e) =>
                  onChangeSettings({ ...settings, customTo: e.target.value })
                }
                className="w-full rounded-[2px] border border-[#272B38] bg-[#090A0E] px-2.5 py-2 text-xs text-[#F7F8FB] font-mono-tabular"
              />
            </label>
          </div>
          <button
            type="button"
            onClick={() =>
              onApplyFilters(
                settings.excludedWorkspaceIds,
                settings.customFrom,
                settings.customTo
              )
            }
            className="w-full rounded-[2px] bg-[#3B82F6] hover:bg-[#60A5FA] py-2.5 text-xs font-bold uppercase tracking-wider text-[#090A0E] transition cursor-pointer"
          >
            Apply Date Filter
          </button>
        </div>

        {report.availableWorkspaces.length > 0 && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-[11px] font-bold font-mono-tabular uppercase tracking-[0.18em] text-[#A1A9BD]">
                Workspaces ({report.availableWorkspaces.length})
              </h3>
              {settings.excludedWorkspaceIds.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    onChangeSettings({ ...settings, excludedWorkspaceIds: [] });
                    onApplyFilters([], settings.customFrom, settings.customTo);
                  }}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#00E599] hover:underline cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" /> Restore all
                </button>
              )}
            </div>

            <div className="space-y-2.5">
              {report.availableWorkspaces.map((ws) => {
                const isExcluded = settings.excludedWorkspaceIds.includes(ws.workspaceId);
                return (
                  <div
                    key={ws.workspaceId}
                    className={`rounded-[2px] border p-3 space-y-2 ${
                      isExcluded
                        ? "border-[#272B38] bg-[#090A0E] opacity-55"
                        : "border-[#272B38] bg-[#171A24]"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[#F7F8FB] truncate">
                          {settings.hideWorkspaceNames ? ws.anonymizedLabel : ws.label}
                        </p>
                        <p className="text-[11px] font-mono-tabular text-[#6C7489]">
                          {ws.sessions} sessions · {ws.anonymizedLabel}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => toggleWorkspaceExclusion(ws.workspaceId)}
                        className={`rounded-[2px] px-2.5 py-1 text-xs font-bold uppercase tracking-wider border cursor-pointer ${
                          isExcluded
                            ? "border-[#00E599] bg-[#00E599] text-[#090A0E]"
                            : "border-[#3A4054] bg-[#090A0E] text-[#F7F8FB] hover:border-[#FF4D6D] hover:text-[#FF4D6D]"
                        }`}
                      >
                        {isExcluded ? "Include" : "Exclude"}
                      </button>
                    </div>
                    <input
                      type="text"
                      placeholder={`Custom alias (optional, e.g. ${ws.anonymizedLabel})`}
                      value={settings.workspaceAliases[ws.workspaceId] ?? ""}
                      onChange={(e) =>
                        onChangeSettings({
                          ...settings,
                          workspaceAliases: {
                            ...settings.workspaceAliases,
                            [ws.workspaceId]: e.target.value
                          }
                        })
                      }
                      className="w-full rounded-[2px] border border-[#272B38] bg-[#090A0E] px-2.5 py-1.5 text-xs text-[#F7F8FB] placeholder:text-[#6C7489]"
                    />
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
