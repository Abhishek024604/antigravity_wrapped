import { formatNumber, formatPercent, type TaskCategoryShare } from "@agy-wrapped/shared";

const CATEGORY_COLORS: Record<string, string> = {
  coding: "#00E599",
  debugging: "#FF4D6D",
  testing: "#FFB800",
  refactoring: "#3B82F6",
  research: "#8B5CF6",
  documentation: "#06B6D4",
  other: "#6C7489"
};

export function CategoryChart({ categories }: { categories: TaskCategoryShare[] }) {
  return (
    <div className="space-y-3.5">
      {categories.map((cat) => {
        const color = CATEGORY_COLORS[cat.id] ?? "#6C7489";
        return (
          <div key={cat.id} className="space-y-1.5">
            <div className="flex items-baseline justify-between gap-3 text-sm">
              <div className="flex items-center gap-2.5 min-w-0">
                <span
                  className="w-3 h-3 shrink-0"
                  style={{ backgroundColor: color }}
                />
                <span className="font-bold text-[#F7F8FB] truncate">{cat.label}</span>
              </div>
              <div className="shrink-0 font-mono-tabular text-xs text-[#A1A9BD]">
                <span className="text-[#F7F8FB] font-bold mr-2">
                  {formatPercent(cat.sharePercent)}
                </span>
                <span>({formatNumber(cat.sessions)})</span>
              </div>
            </div>
            <div className="h-3 bg-[#171A24] border border-[#272B38] overflow-hidden">
              <div
                className="h-full"
                style={{ width: `${Math.max(3, cat.sharePercent)}%`, backgroundColor: color }}
              />
            </div>
            <p className="text-[11px] text-[#6C7489]">{cat.ruleSummary}</p>
          </div>
        );
      })}
    </div>
  );
}
