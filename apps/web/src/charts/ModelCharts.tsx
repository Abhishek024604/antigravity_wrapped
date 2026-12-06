import {
  formatCompactNumber,
  formatNumber,
  formatPercent,
  type ModelRequestShare,
  type ModelTokenShare
} from "@agy-wrapped/shared";

const SERIES_COLORS = ["#00E599", "#3B82F6", "#FFB800", "#FF4D6D", "#8B5CF6", "#06B6D4"];

interface ModelChartsProps {
  mode: "requests" | "tokens";
  byRequests: ModelRequestShare[] | null;
  byTokens: ModelTokenShare[] | null;
}

export function ModelCharts({ mode, byRequests, byTokens }: ModelChartsProps) {
  const items =
    mode === "requests"
      ? (byRequests ?? []).map((m) => ({
          key: m.model,
          name: m.displayName,
          raw: m.model,
          share: m.sharePercent,
          valueLabel: `${formatNumber(m.requests)} turns`
        }))
      : (byTokens ?? []).map((m) => ({
          key: m.model,
          name: m.displayName,
          raw: m.model,
          share: m.sharePercent,
          valueLabel: `${formatCompactNumber(m.totalTokens)} tokens`
        }));

  if (items.length === 0) {
    return (
      <div className="border-l-4 border-[#3A4054] bg-[#171A24] p-5 text-sm text-[#A1A9BD]">
        {mode === "tokens"
          ? "Token counts per model are unavailable in your recorded transcripts."
          : "No model identifiers were recorded in this period."}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Solid multi-color segmented proportion bar */}
      <div className="w-full h-5 bg-[#171A24] border border-[#272B38] flex overflow-hidden">
        {items.slice(0, 6).map((item, idx) => (
          <div
            key={item.key}
            title={`${item.name}: ${formatPercent(item.share)}`}
            style={{
              width: `${Math.max(1.5, item.share)}%`,
              backgroundColor: SERIES_COLORS[idx % SERIES_COLORS.length]
            }}
            className="h-full border-r border-[#090A0E] last:border-r-0"
          />
        ))}
      </div>

      {/* Crisp solid horizontal breakdown rows */}
      <div className="space-y-3">
        {items.slice(0, 6).map((item, idx) => {
          const color = SERIES_COLORS[idx % SERIES_COLORS.length];
          return (
            <div key={item.key} className="space-y-1.5">
              <div className="flex items-baseline justify-between gap-3 text-sm">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className="w-3 h-3 shrink-0"
                    style={{ backgroundColor: color }}
                  />
                  <span className="font-bold text-[#F7F8FB] truncate">{item.name}</span>
                </div>
                <div className="shrink-0 font-mono-tabular text-xs text-[#A1A9BD]">
                  <span className="text-[#F7F8FB] font-bold mr-2">
                    {formatPercent(item.share)}
                  </span>
                  <span>({item.valueLabel})</span>
                </div>
              </div>
              <div className="h-3 w-full bg-[#171A24] border border-[#272B38] overflow-hidden">
                <div
                  className="h-full transition-all duration-200"
                  style={{
                    width: `${Math.max(3, item.share)}%`,
                    backgroundColor: color
                  }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
