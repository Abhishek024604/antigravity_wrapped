import { useMemo, useState } from "react";
import type { DailyActivityPoint } from "@agy-wrapped/shared";

interface ActivityHeatmapProps {
  dailyActivity: DailyActivityPoint[];
  year?: number;
}

interface DayCell {
  date: string;
  week: number;
  weekday: number;
  events: number;
  sessions: number;
  level: 0 | 1 | 2 | 3 | 4;
}

const LEVEL_CLASSES: Record<DayCell["level"], string> = {
  0: "fill-[#171A24] stroke-[#272B38]",
  1: "fill-[#065F46] stroke-[#065F46]",
  2: "fill-[#059669] stroke-[#059669]",
  3: "fill-[#10B981] stroke-[#10B981]",
  4: "fill-[#00E599] stroke-[#00E599]"
};

export function ActivityHeatmap({ dailyActivity, year }: ActivityHeatmapProps) {
  const [hovered, setHovered] = useState<DayCell | null>(null);

  const { cells, weeksCount, monthLabels } = useMemo(() => {
    const targetYear =
      year ??
      (dailyActivity[0]
        ? Number.parseInt(dailyActivity[0].date.slice(0, 4), 10)
        : new Date().getFullYear());

    const byDate = new Map<string, DailyActivityPoint>();
    let maxEvents = 0;
    for (const pt of dailyActivity) {
      byDate.set(pt.date, pt);
      if (pt.events > maxEvents) maxEvents = pt.events;
    }

    const start = new Date(Date.UTC(targetYear, 0, 1));
    const end = new Date(Date.UTC(targetYear, 11, 31));
    const startWeekday = start.getUTCDay();

    const list: DayCell[] = [];
    const months: Array<{ label: string; week: number }> = [];
    let lastMonth = -1;

    const totalDays = Math.round((end.getTime() - start.getTime()) / 86_400_000) + 1;

    for (let i = 0; i < totalDays; i++) {
      const cur = new Date(start.getTime() + i * 86_400_000);
      const ymd = cur.toISOString().slice(0, 10);
      const weekday = cur.getUTCDay();
      const week = Math.floor((i + startWeekday) / 7);
      const m = cur.getUTCMonth();

      if (m !== lastMonth) {
        lastMonth = m;
        months.push({
          label: cur.toLocaleString("en-US", { month: "short", timeZone: "UTC" }).toUpperCase(),
          week
        });
      }

      const pt = byDate.get(ymd);
      const events = pt?.events ?? 0;
      const sessions = pt?.sessions ?? 0;

      let level: DayCell["level"] = 0;
      if (events > 0 && maxEvents > 0) {
        const ratio = events / maxEvents;
        if (ratio >= 0.75) level = 4;
        else if (ratio >= 0.45) level = 3;
        else if (ratio >= 0.2) level = 2;
        else level = 1;
      }

      list.push({ date: ymd, week, weekday, events, sessions, level });
    }

    const totalWeeks = Math.ceil((totalDays + startWeekday) / 7);
    return { cells: list, weeksCount: totalWeeks, monthLabels: months };
  }, [dailyActivity, year]);

  const cellSize = 11;
  const gap = 3;
  const leftPad = 30;
  const topPad = 20;
  const svgWidth = leftPad + weeksCount * (cellSize + gap) + 8;
  const svgHeight = topPad + 7 * (cellSize + gap) + 6;

  return (
    <div className="space-y-3">
      <div className="overflow-x-auto pb-1">
        <svg
          viewBox={`0 0 ${svgWidth} ${svgHeight}`}
          className="w-full min-w-[620px] h-auto select-none"
          role="img"
          aria-label="Daily activity heatmap across the year"
        >
          {monthLabels.map((m) => (
            <text
              key={`${m.label}-${m.week}`}
              x={leftPad + m.week * (cellSize + gap)}
              y={12}
              className="fill-[#A1A9BD] text-[9px] font-bold font-mono-tabular"
            >
              {m.label}
            </text>
          ))}
          {["", "MON", "", "WED", "", "FRI", ""].map((lbl, idx) =>
            lbl ? (
              <text
                key={lbl}
                x={0}
                y={topPad + idx * (cellSize + gap) + 9}
                className="fill-[#6C7489] text-[8px] font-bold font-mono-tabular"
              >
                {lbl}
              </text>
            ) : null
          )}
          {cells.map((cell) => (
            <rect
              key={cell.date}
              x={leftPad + cell.week * (cellSize + gap)}
              y={topPad + cell.weekday * (cellSize + gap)}
              width={cellSize}
              height={cellSize}
              rx={0}
              strokeWidth={1}
              className={`${LEVEL_CLASSES[cell.level]} transition-opacity hover:opacity-80 cursor-pointer`}
              onMouseEnter={() => setHovered(cell)}
              onFocus={() => setHovered(cell)}
              tabIndex={0}
              aria-label={`${cell.date}: ${cell.sessions} sessions, ${cell.events} steps`}
            />
          ))}
        </svg>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#A1A9BD]">
        <div className="min-h-[20px]">
          {hovered ? (
            <span className="inline-block bg-[#00E599] text-[#090A0E] px-2 py-0.5 font-bold font-mono-tabular">
              {hovered.date} · {hovered.sessions} SESSION{hovered.sessions === 1 ? "" : "S"} ·{" "}
              {hovered.events} STEP{hovered.events === 1 ? "" : "S"}
            </span>
          ) : (
            <span>Hover or focus any day cell to inspect session &amp; step counts.</span>
          )}
        </div>
        <div className="flex items-center gap-1.5 font-mono-tabular text-[11px]">
          <span>LESS</span>
          {(
            [
              "#171A24",
              "#065F46",
              "#059669",
              "#10B981",
              "#00E599"
            ] as const
          ).map((hex) => (
            <span
              key={hex}
              className="inline-block w-3 h-3 border border-[#272B38]"
              style={{ backgroundColor: hex }}
            />
          ))}
          <span>MORE</span>
        </div>
      </div>
    </div>
  );
}
