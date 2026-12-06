import type { HourlyActivityPoint } from "@agy-wrapped/shared";

interface HourlyChartProps {
  data: HourlyActivityPoint[] | null;
  unavailableReason?: string;
}

export function HourlyChart({ data, unavailableReason }: HourlyChartProps) {
  if (!data || data.length === 0) {
    return (
      <div className="border-l-4 border-[#3A4054] bg-[#171A24] p-4 text-sm text-[#A1A9BD]">
        <p className="font-bold text-[#F7F8FB] uppercase tracking-wider text-xs">
          Time-of-day distribution unavailable
        </p>
        <p className="mt-1 text-xs">
          {unavailableReason ??
            "Insufficient reliable timestamped events to characterize work hours."}
        </p>
      </div>
    );
  }

  const maxEvents = Math.max(1, ...data.map((d) => d.events));

  return (
    <div className="space-y-2.5">
      <svg
        viewBox="0 0 480 112"
        className="w-full h-28"
        role="img"
        aria-label="Recorded events by hour of day"
      >
        {data.map((pt, i) => {
          const barHeight = Math.max(3, Math.round((pt.events / maxEvents) * 78));
          const x = i * 20 + 2;
          const y = 84 - barHeight;
          const isNight = pt.hour >= 22 || pt.hour <= 4;
          return (
            <g key={pt.hour}>
              <rect
                x={x}
                y={y}
                width={15}
                height={barHeight}
                rx={0}
                fill={
                  pt.events === 0
                    ? "#1E222E"
                    : isNight
                      ? "#8B5CF6"
                      : "#00E599"
                }
              >
                <title>{`${pt.label}: ${pt.events} steps`}</title>
              </rect>
              {pt.hour % 6 === 0 && (
                <text
                  x={x + 7}
                  y={104}
                  textAnchor="middle"
                  className="fill-[#A1A9BD] text-[10px] font-bold font-mono-tabular"
                >
                  {String(pt.hour).padStart(2, "0")}
                </text>
              )}
            </g>
          );
        })}
      </svg>
      <div className="flex items-center justify-between text-[11px] font-mono-tabular text-[#A1A9BD]">
        <span>LOCAL HOUR (00–23)</span>
        <div className="flex items-center gap-4">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 bg-[#00E599]" />
            DAY (05–21)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 bg-[#8B5CF6]" />
            NIGHT (22–04)
          </span>
        </div>
      </div>
    </div>
  );
}
