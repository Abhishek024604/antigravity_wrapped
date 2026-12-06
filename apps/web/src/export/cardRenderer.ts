import {
  formatCompactNumber,
  formatDurationMs,
  formatMetricCoverageBadge,
  formatNumber,
  formatPercent,
  formatShortDateRange,
  resolveWorkspaceName,
  sanitizeReportForPublicExport,
  type CardId,
  type ExportAspect,
  type WrappedReport
} from "@agy-wrapped/shared";
import type { UserPrivacySettings } from "../types.js";

export interface CardRenderOptions {
  publicSafe: boolean;
  includeAttribution: boolean;
  privacy: UserPrivacySettings;
}

export const EXPORT_CARD_OPTIONS: Array<{ id: Exclude<CardId, "card-10">; label: string }> = [
  { id: "card-1", label: "1 · The Opening" },
  { id: "card-2", label: "2 · Year in Numbers" },
  { id: "card-3", label: "3 · AI Work Rhythm" },
  { id: "card-4", label: "4 · Model Mix" },
  { id: "card-5", label: "5 · Project Universe" },
  { id: "card-6", label: "6 · Longest Session" },
  { id: "card-7", label: "7 · What You Worked On" },
  { id: "card-8", label: "8 · Developer Archetype" },
  { id: "card-9", label: "9 · Standout Moment" }
];

export function getCanvasDimensions(aspect: ExportAspect): { width: number; height: number } {
  switch (aspect) {
    case "portrait":
      return { width: 1080, height: 1350 };
    case "square":
      return { width: 1080, height: 1080 };
    case "landscape":
      return { width: 1920, height: 1080 };
  }
}

const BRAND_STRIPE = ["#00E599", "#3B82F6", "#FFB800", "#FF4D6D", "#8B5CF6"];

const CARD_PALETTES: Record<string, { primary: string; secondary: string; tag: string }> = {
  "card-1": { primary: "#00E599", secondary: "#3B82F6", tag: "01 · OPENING" },
  "card-2": { primary: "#00E599", secondary: "#3B82F6", tag: "02 · SCALE" },
  "card-3": { primary: "#FFB800", secondary: "#00E599", tag: "03 · CADENCE" },
  "card-4": { primary: "#8B5CF6", secondary: "#06B6D4", tag: "04 · MODEL MIX" },
  "card-5": { primary: "#06B6D4", secondary: "#00E599", tag: "05 · WORKSPACES" },
  "card-6": { primary: "#FFB800", secondary: "#FF4D6D", tag: "06 · DEEP SESSION" },
  "card-7": { primary: "#FF4D6D", secondary: "#3B82F6", tag: "07 · WORK TOPICS" },
  "card-8": { primary: "#8B5CF6", secondary: "#00E599", tag: "08 · ARCHETYPE" },
  "card-9": { primary: "#FFB800", secondary: "#00E599", tag: "09 · HIGHLIGHTS" }
};

const SANS_FONT = '"Inter", "Segoe UI", -apple-system, BlinkMacSystemFont, sans-serif';
const MONO_FONT = '"JetBrains Mono", "Cascadia Code", ui-monospace, monospace';

function fitText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let out = text;
  while (out.length > 1 && ctx.measureText(`${out}…`).width > maxWidth) {
    out = out.slice(0, -1);
  }
  return `${out}…`;
}

function drawWrappedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxLines = 4
): number {
  const words = text.split(/\s+/);
  let line = "";
  let curY = y;
  let linesDrawn = 0;

  for (let i = 0; i < words.length; i++) {
    const testLine = line ? `${line} ${words[i]}` : words[i]!;
    if (ctx.measureText(testLine).width > maxWidth && line) {
      linesDrawn += 1;
      if (linesDrawn >= maxLines) {
        ctx.fillText(fitText(ctx, `${line} ${words.slice(i).join(" ")}`, maxWidth), x, curY);
        return curY + lineHeight;
      }
      ctx.fillText(line, x, curY);
      line = words[i]!;
      curY += lineHeight;
    } else {
      line = testLine;
    }
  }
  if (line) {
    ctx.fillText(fitText(ctx, line, maxWidth), x, curY);
    curY += lineHeight;
  }
  return curY;
}

export function renderCardToCanvas(
  canvas: HTMLCanvasElement,
  cardId: Exclude<CardId, "card-10">,
  rawReport: WrappedReport,
  aspect: ExportAspect,
  options: CardRenderOptions
): void {
  const { width, height } = getCanvasDimensions(aspect);
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const report = options.publicSafe
    ? sanitizeReportForPublicExport(rawReport, {
        hideWorkspaceNames: true,
        hideSessionTitles: true,
        workspaceAliases: options.privacy.workspaceAliases
      })
    : sanitizeReportForPublicExport(rawReport, {
        hideWorkspaceNames: options.privacy.hideWorkspaceNames,
        hideSessionTitles: options.privacy.hideSessionTitles,
        workspaceAliases: options.privacy.workspaceAliases
      });

  const palette = CARD_PALETTES[cardId] ?? {
    primary: "#00E599",
    secondary: "#3B82F6",
    tag: "WRAPPED"
  };
  const isLandscape = aspect === "landscape";
  const isSquare = aspect === "square";
  const pad = isLandscape ? 88 : 68;
  const frameInset = 28;
  const frameW = width - frameInset * 2;
  const frameH = height - frameInset * 2;

  // 1. Solid dark canvas
  ctx.fillStyle = "#090A0E";
  ctx.fillRect(0, 0, width, height);

  // 2. Architectural crisp grid lines
  ctx.strokeStyle = "#141720";
  ctx.lineWidth = 1;
  const gridStep = 64;
  for (let gx = frameInset; gx < width - frameInset; gx += gridStep) {
    ctx.beginPath();
    ctx.moveTo(gx, frameInset);
    ctx.lineTo(gx, height - frameInset);
    ctx.stroke();
  }
  for (let gy = frameInset; gy < height - frameInset; gy += gridStep) {
    ctx.beginPath();
    ctx.moveTo(frameInset, gy);
    ctx.lineTo(width - frameInset, gy);
    ctx.stroke();
  }

  // 3. Sharp outer card container with crisp 2px border
  ctx.fillStyle = "#0D0F15";
  ctx.fillRect(frameInset, frameInset, frameW, frameH);
  ctx.strokeStyle = "#272B38";
  ctx.lineWidth = 2;
  ctx.strokeRect(frameInset, frameInset, frameW, frameH);

  // 4. Signature 5-block solid multi-color header stripe
  const stripeH = 14;
  const stripeSegW = frameW / BRAND_STRIPE.length;
  BRAND_STRIPE.forEach((hex, idx) => {
    ctx.fillStyle = hex;
    ctx.fillRect(frameInset + idx * stripeSegW, frameInset, Math.ceil(stripeSegW), stripeH);
  });

  // 5. Header row: solid brand badge + solid card tag
  const headerY = frameInset + stripeH + 38;
  ctx.fillStyle = palette.primary;
  const brandLabel = `ANTIGRAVITY WRAPPED · ${report.period.label.toUpperCase()}`;
  ctx.font = `800 20px ${MONO_FONT}`;
  const brandW = ctx.measureText(brandLabel).width + 28;
  ctx.fillRect(pad, headerY, brandW, 40);
  ctx.fillStyle = "#090A0E";
  ctx.fillText(brandLabel, pad + 14, headerY + 27);

  // Right tag
  const rightTagText = report.isDemo ? `${palette.tag} · DEMO` : palette.tag;
  ctx.font = `800 18px ${MONO_FONT}`;
  const tagW = ctx.measureText(rightTagText).width + 24;
  ctx.fillStyle = "#171A24";
  ctx.fillRect(width - pad - tagW, headerY, tagW, 40);
  ctx.strokeStyle = "#3A4054";
  ctx.lineWidth = 1.5;
  ctx.strokeRect(width - pad - tagW, headerY, tagW, 40);
  ctx.fillStyle = "#F7F8FB";
  ctx.fillText(rightTagText, width - pad - tagW + 12, headerY + 26);

  const bodyTop = headerY + 76;
  const contentWidth = width - pad * 2;
  const footerTop = height - frameInset - 66;

  const drawSolidTile = (
    x: number,
    y: number,
    w: number,
    h: number,
    opts: {
      label: string;
      val: string;
      sub?: string;
      solidBg?: string;
      accentTop?: string;
    }
  ) => {
    const isSolid = Boolean(opts.solidBg);
    ctx.fillStyle = opts.solidBg ?? "#11131A";
    ctx.fillRect(x, y, w, h);

    if (isSolid) {
      ctx.strokeStyle = opts.solidBg!;
      ctx.lineWidth = 2;
      ctx.strokeRect(x, y, w, h);
    } else {
      ctx.strokeStyle = "#272B38";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x, y, w, h);
      if (opts.accentTop) {
        ctx.fillStyle = opts.accentTop;
        ctx.fillRect(x, y, w, 6);
      }
    }

    ctx.fillStyle = isSolid ? "#090A0E" : "#A1A9BD";
    ctx.font = `800 16px ${MONO_FONT}`;
    ctx.fillText(fitText(ctx, opts.label.toUpperCase(), w - 44), x + 22, y + 36);

    const valSize = isLandscape ? 52 : isSquare ? 42 : h < 160 ? 40 : 48;
    const valBaseline = h < 160 ? y + 86 : y + Math.min(h - 50, 104);
    ctx.fillStyle = isSolid ? "#090A0E" : "#F7F8FB";
    ctx.font = `900 ${valSize}px ${MONO_FONT}`;
    ctx.fillText(fitText(ctx, opts.val, w - 44), x + 22, valBaseline);

    if (opts.sub) {
      ctx.fillStyle = isSolid ? "#090A0E" : "#A1A9BD";
      ctx.font = `600 16px ${SANS_FONT}`;
      ctx.fillText(fitText(ctx, opts.sub, w - 44), x + 22, y + h - 20);
    }
  };

  if (cardId === "card-1") {
    ctx.fillStyle = "#F7F8FB";
    ctx.font = `900 ${isLandscape ? 92 : isSquare ? 72 : 82}px ${SANS_FONT}`;
    let cy = drawWrappedText(
      ctx,
      "Your year, powered by agents.",
      pad,
      bodyTop + 72,
      contentWidth,
      isLandscape ? 100 : 88,
      3
    );

    ctx.fillStyle = "#A1A9BD";
    ctx.font = `500 ${isLandscape ? 32 : 28}px ${SANS_FONT}`;
    cy = drawWrappedText(
      ctx,
      `Local-first agent analytics for ${report.period.label} across ${report.sourcesDetected.length || 1} Antigravity source${report.sourcesDetected.length === 1 ? "" : "s"}.`,
      pad,
      cy + 26,
      contentWidth * 0.9,
      42,
      3
    );

    const observedWindow = formatShortDateRange(
      report.observedCoverage.earliestDate,
      report.observedCoverage.latestDate
    );
    const tileH = isSquare ? 156 : 184;
    const tileY = footerTop - tileH - 30;
    const tileW = (contentWidth - 20) / 2;

    drawSolidTile(pad, tileY, tileW, tileH, {
      label: "Unique Sessions",
      val:
        report.summary.totalSessions.value !== null
          ? formatNumber(report.summary.totalSessions.value)
          : "Unavailable",
      sub: `${report.deduplication.duplicatesCollapsed} duplicates collapsed`,
      solidBg: "#00E599"
    });
    drawSolidTile(pad + tileW + 20, tileY, tileW, tileH, {
      label: "Covered Window",
      val:
        report.summary.activeDays.value !== null
          ? `${formatNumber(report.summary.activeDays.value)} active d`
          : "Unavailable",
      sub: observedWindow ? `${observedWindow} · ${report.period.timezone}` : report.period.timezone,
      solidBg: "#3B82F6"
    });
  } else if (cardId === "card-2") {
    const observedWindow = formatShortDateRange(
      report.observedCoverage.earliestDate,
      report.observedCoverage.latestDate
    );
    const tokCov = formatMetricCoverageBadge(
      report.summary.tokens.totalRecordedTokens.provenance
    );

    ctx.fillStyle = "#F7F8FB";
    ctx.font = `900 54px ${SANS_FONT}`;
    ctx.fillText("Your year in numbers", pad, bodyTop + 34);

    if (observedWindow) {
      ctx.fillStyle = "#A1A9BD";
      ctx.font = `700 17px ${MONO_FONT}`;
      ctx.fillText(
        `COVERED WINDOW: ${observedWindow} (${report.observedCoverage.activeSpanDays}d span)`,
        pad,
        bodyTop + 64
      );
    }

    const tileW = (contentWidth - 20) / 2;
    const tileH = isLandscape ? 190 : isSquare ? 175 : 210;
    const startY = bodyTop + (observedWindow ? 90 : 82);

    drawSolidTile(pad, startY, tileW, tileH, {
      label: "Total Sessions",
      val:
        report.summary.totalSessions.value !== null
          ? formatNumber(report.summary.totalSessions.value)
          : "Unavailable",
      sub: `${report.deduplication.duplicatesCollapsed} duplicates collapsed`,
      solidBg: "#00E599"
    });
    drawSolidTile(pad + tileW + 20, startY, tileW, tileH, {
      label: "Active Days",
      val:
        report.summary.activeDays.value !== null
          ? formatNumber(report.summary.activeDays.value)
          : "Unavailable",
      sub: observedWindow ?? report.period.label,
      accentTop: "#3B82F6"
    });
    drawSolidTile(pad, startY + tileH + 20, tileW, tileH, {
      label: "Recorded Steps",
      val:
        report.summary.totalSteps.value !== null
          ? formatCompactNumber(report.summary.totalSteps.value)
          : "Unavailable",
      sub: `${formatNumber(report.summary.userPrompts.value ?? 0)} user prompts`,
      accentTop: "#8B5CF6"
    });
    drawSolidTile(pad + tileW + 20, startY + tileH + 20, tileW, tileH, {
      label: "Recorded Tokens",
      val:
        report.summary.tokens.totalRecordedTokens.value !== null
          ? formatCompactNumber(report.summary.tokens.totalRecordedTokens.value)
          : "Unavailable",
      sub:
        report.summary.tokens.totalRecordedTokens.value !== null
          ? tokCov ?? "input + cache + output"
          : "Unavailable in source logs",
      solidBg: "#FFB800"
    });

    // Bottom solid callout bar for tool calls + token buckets
    const barY = startY + (tileH + 20) * 2;
    const remH = footerTop - barY - 22;
    if (remH >= 110) {
      const halfW = (contentWidth - 20) / 2;
      if (remH >= 240 && !isLandscape) {
        drawSolidTile(pad, barY, contentWidth, 134, {
          label: "Agent Tool Invocations",
          val:
            report.summary.toolInvocations.value !== null
              ? formatCompactNumber(report.summary.toolInvocations.value)
              : "Unavailable",
          sub: `${formatNumber(report.summary.modelResponses.value ?? 0)} model planner turns`,
          accentTop: "#06B6D4"
        });
        const tokY = barY + 154;
        const tokH = Math.min(148, footerTop - tokY - 20);
        const colW = (contentWidth - 32) / 3;
        drawSolidTile(pad, tokY, colW, tokH, {
          label: "Input Tokens",
          val:
            report.summary.tokens.inputTokens.value !== null
              ? formatCompactNumber(report.summary.tokens.inputTokens.value)
              : "—",
          accentTop: "#00E599"
        });
        drawSolidTile(pad + colW + 16, tokY, colW, tokH, {
          label: "Cached Read",
          val:
            report.summary.tokens.cachedTokens.value !== null
              ? formatCompactNumber(report.summary.tokens.cachedTokens.value)
              : "—",
          accentTop: "#3B82F6"
        });
        drawSolidTile(pad + (colW + 16) * 2, tokY, colW, tokH, {
          label: "Output Tokens",
          val:
            report.summary.tokens.outputTokens.value !== null
              ? formatCompactNumber(report.summary.tokens.outputTokens.value)
              : "—",
          accentTop: "#FF4D6D"
        });
      } else {
        drawSolidTile(pad, barY, halfW, Math.min(134, remH), {
          label: "Agent Tool Invocations",
          val:
            report.summary.toolInvocations.value !== null
              ? formatCompactNumber(report.summary.toolInvocations.value)
              : "Unavailable",
          sub: `${formatNumber(report.summary.modelResponses.value ?? 0)} model turns`,
          accentTop: "#06B6D4"
        });
        drawSolidTile(pad + halfW + 20, barY, halfW, Math.min(134, remH), {
          label: "Output Tokens",
          val:
            report.summary.tokens.outputTokens.value !== null
              ? formatCompactNumber(report.summary.tokens.outputTokens.value)
              : "Unavailable",
          sub: "Model completions",
          accentTop: "#FF4D6D"
        });
      }
    }
  } else if (cardId === "card-3") {
    ctx.fillStyle = "#F7F8FB";
    ctx.font = `900 54px ${SANS_FONT}`;
    ctx.fillText("Your AI work rhythm", pad, bodyTop + 34);

    const streak = report.rhythm.longestStreak.value;
    const topMonth = report.rhythm.mostActiveMonth.value;
    const topWeekday = report.rhythm.mostActiveWeekday.value;

    const tileW = (contentWidth - 32) / 3;
    const rowY = bodyTop + 82;
    const tileH = isSquare ? 158 : 178;

    drawSolidTile(pad, rowY, tileW, tileH, {
      label: "Longest Streak",
      val: streak ? `${streak.days}d` : "—",
      sub: streak ? `${streak.startDate} → ${streak.endDate}` : "No streak",
      solidBg: "#FFB800"
    });
    drawSolidTile(pad + tileW + 16, rowY, tileW, tileH, {
      label: "Peak Month",
      val: topMonth ? topMonth.label : "—",
      sub: topMonth ? `${topMonth.sessions} sessions` : undefined,
      solidBg: "#00E599"
    });
    drawSolidTile(pad + (tileW + 16) * 2, rowY, tileW, tileH, {
      label: "Top Weekday",
      val: topWeekday ? topWeekday.label : "—",
      sub: topWeekday ? `${topWeekday.events} steps` : undefined,
      solidBg: "#3B82F6"
    });

    // Crisp compact 52-week square heatmap grid + monthly solid bar chart
    const heatBoxY = rowY + tileH + 24;
    const availBottomH = footerTop - heatBoxY - 20;
    if (availBottomH >= 150) {
      const targetYear = report.period.year ?? new Date().getFullYear();
      const byDate = new Map<string, number>();
      let maxEv = 0;
      for (const d of report.rhythm.dailyActivity) {
        byDate.set(d.date, d.events);
        if (d.events > maxEv) maxEv = d.events;
      }

      const start = new Date(Date.UTC(targetYear, 0, 1));
      const end = new Date(Date.UTC(targetYear, 11, 31));
      const startWd = start.getUTCDay();
      const totalDays = Math.round((end.getTime() - start.getTime()) / 86_400_000) + 1;
      const totalWeeks = Math.ceil((totalDays + startWd) / 7);

      const availW = contentWidth - 40;
      const pitchX = Math.floor(availW / totalWeeks);
      const cellSize = Math.max(4, pitchX - 3);
      const stepY = cellSize + 3;
      const gridTotalH = stepY * 7;
      const heatBoxH = Math.min(availBottomH, gridTotalH + 74);

      ctx.fillStyle = "#11131A";
      ctx.fillRect(pad, heatBoxY, contentWidth, heatBoxH);
      ctx.strokeStyle = "#272B38";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(pad, heatBoxY, contentWidth, heatBoxH);

      const observedWindow = formatShortDateRange(
        report.observedCoverage.earliestDate,
        report.observedCoverage.latestDate
      );
      ctx.fillStyle = "#F7F8FB";
      ctx.font = `800 17px ${MONO_FONT}`;
      ctx.fillText(
        `DAILY HEATMAP · ${observedWindow ?? report.period.label}`,
        pad + 20,
        heatBoxY + 34
      );

      const gridX = pad + 20;
      const gridY = heatBoxY + 52;
      const HEAT_SOLID = ["#171A24", "#065F46", "#059669", "#10B981", "#00E599"];

      for (let i = 0; i < totalDays; i++) {
        const cur = new Date(start.getTime() + i * 86_400_000);
        const ymd = cur.toISOString().slice(0, 10);
        const wd = cur.getUTCDay();
        const wk = Math.floor((i + startWd) / 7);
        const ev = byDate.get(ymd) ?? 0;

        let lvl = 0;
        if (ev > 0 && maxEv > 0) {
          const r = ev / maxEv;
          if (r >= 0.75) lvl = 4;
          else if (r >= 0.45) lvl = 3;
          else if (r >= 0.2) lvl = 2;
          else lvl = 1;
        }
        ctx.fillStyle = HEAT_SOLID[lvl]!;
        ctx.fillRect(gridX + wk * pitchX, gridY + wd * stepY, cellSize, cellSize);
      }

      // Monthly solid bar chart below heatmap when Portrait/Tall space remains
      const monthBoxY = heatBoxY + heatBoxH + 22;
      const monthBoxH = footerTop - monthBoxY - 20;
      const months = report.rhythm.monthlyActivity;
      if (monthBoxH >= 180 && months.length > 0) {
        ctx.fillStyle = "#11131A";
        ctx.fillRect(pad, monthBoxY, contentWidth, monthBoxH);
        ctx.strokeStyle = "#272B38";
        ctx.lineWidth = 1.5;
        ctx.strokeRect(pad, monthBoxY, contentWidth, monthBoxH);

        ctx.fillStyle = "#F7F8FB";
        ctx.font = `800 17px ${MONO_FONT}`;
        ctx.fillText("MONTHLY ACTIVITY CADENCE", pad + 20, monthBoxY + 34);

        const maxMonthEv = Math.max(1, ...months.map((m) => m.events));
        const chartPadX = pad + 20;
        const chartW = contentWidth - 40;
        const barGap = 10;
        const barW = Math.max(16, Math.floor((chartW - barGap * (months.length - 1)) / months.length));
        const maxBarH = monthBoxH - 96;
        const baselineY = monthBoxY + monthBoxH - 36;

        months.forEach((m, idx) => {
          const bh = Math.max(10, Math.round((m.events / maxMonthEv) * maxBarH));
          const bx = chartPadX + idx * (barW + barGap);
          const by = baselineY - bh;
          const isTop = m.month === topMonth?.month;
          ctx.fillStyle = isTop ? "#FFB800" : "#00E599";
          ctx.fillRect(bx, by, barW, bh);

          ctx.fillStyle = isTop ? "#FFB800" : "#A1A9BD";
          ctx.font = `700 14px ${MONO_FONT}`;
          ctx.fillText(m.label.slice(0, 3).toUpperCase(), bx + 2, baselineY + 20);
        });
      }
    }
  } else if (cardId === "card-4") {
    ctx.fillStyle = "#F7F8FB";
    ctx.font = `900 54px ${SANS_FONT}`;
    ctx.fillText("Your model mix", pad, bodyTop + 34);

    const topModel = report.models.topModelByRequests.value;
    const modelCovBadge = formatMetricCoverageBadge(report.models.byRequests.provenance);
    const heroH = 152;
    drawSolidTile(pad, bodyTop + 72, contentWidth, heroH, {
      label: `Top Model (${report.models.modelDiversityCount.value ?? 0} Explored)`,
      val: topModel ? topModel.displayName : "Unavailable",
      sub: topModel
        ? modelCovBadge
          ? `${formatPercent(topModel.sharePercent)} of turns · ${modelCovBadge}`
          : `${formatPercent(topModel.sharePercent)} of recorded model requests`
        : "No model field recorded",
      solidBg: "#8B5CF6"
    });

    const list = (report.models.byRequests.value ?? []).slice(0, 5);
    const barStartY = bodyTop + 72 + heroH + 34;

    // Stacked multi-color bar
    if (list.length > 0) {
      let sx = pad;
      list.forEach((m, i) => {
        const segW = Math.max(8, Math.round((contentWidth * m.sharePercent) / 100));
        ctx.fillStyle = BRAND_STRIPE[i % BRAND_STRIPE.length]!;
        ctx.fillRect(sx, barStartY, Math.min(segW, pad + contentWidth - sx), 20);
        sx += segW;
      });
    }

    const rowHeight = isLandscape ? 72 : isSquare ? 74 : 92;
    list.forEach((m, i) => {
      const y = barStartY + 56 + i * rowHeight;
      if (y + 40 > footerTop) return;
      const color = BRAND_STRIPE[i % BRAND_STRIPE.length]!;

      ctx.fillStyle = color;
      ctx.fillRect(pad, y - 18, 16, 16);

      ctx.fillStyle = "#F7F8FB";
      ctx.font = `700 24px ${SANS_FONT}`;
      const rightLabel = `${formatPercent(m.sharePercent)} · ${formatNumber(m.requests)}`;
      ctx.font = `700 21px ${MONO_FONT}`;
      const rightW = ctx.measureText(rightLabel).width;
      ctx.fillStyle = "#A1A9BD";
      ctx.fillText(rightLabel, width - pad - rightW, y);

      ctx.font = `700 24px ${SANS_FONT}`;
      ctx.fillStyle = "#F7F8FB";
      ctx.fillText(fitText(ctx, m.displayName, contentWidth - rightW - 44), pad + 28, y);

      ctx.fillStyle = "#171A24";
      ctx.fillRect(pad, y + 14, contentWidth, 16);
      ctx.fillStyle = color;
      ctx.fillRect(pad, y + 14, Math.max(18, (contentWidth * m.sharePercent) / 100), 16);
    });
  } else if (cardId === "card-5") {
    ctx.fillStyle = "#F7F8FB";
    ctx.font = `900 54px ${SANS_FONT}`;
    ctx.fillText("Your project universe", pad, bodyTop + 34);

    const count = report.workspaces.distinctWorkspaces.value;
    const wsCovBadge = formatMetricCoverageBadge(
      report.workspaces.distinctWorkspaces.provenance
    );
    const heroH = 148;
    drawSolidTile(pad, bodyTop + 72, contentWidth, heroH, {
      label: "Distinct Workspaces",
      val: count !== null ? `${count} workspaces` : "Unavailable",
      sub:
        options.publicSafe || options.privacy.hideWorkspaceNames
          ? "Workspace names masked"
          : wsCovBadge
            ? `Inferred in ${wsCovBadge}`
            : "Inferred project folders",
      solidBg: "#06B6D4"
    });

    const dist = (report.workspaces.distribution.value ?? []).slice(0, 5);
    const rowStart = bodyTop + 72 + heroH + 46;
    const rowGap = isLandscape ? 74 : isSquare ? 78 : 96;

    dist.forEach((ws, i) => {
      const y = rowStart + i * rowGap;
      if (y + 40 > footerTop) return;
      const color = BRAND_STRIPE[i % BRAND_STRIPE.length]!;
      const label = resolveWorkspaceName(
        ws.workspaceId,
        ws.label,
        ws.anonymizedLabel,
        {
          hideWorkspaceNames: options.publicSafe || options.privacy.hideWorkspaceNames,
          hideSessionTitles: true,
          workspaceAliases: options.privacy.workspaceAliases
        }
      );

      // Solid numbered badge
      ctx.fillStyle = color;
      ctx.fillRect(pad, y - 22, 36, 26);
      ctx.fillStyle = "#090A0E";
      ctx.font = `800 16px ${MONO_FONT}`;
      ctx.fillText(`0${i + 1}`, pad + 8, y - 3);

      const rightText = `${ws.sessions} sessions · ${formatPercent(ws.sharePercent)}`;
      ctx.font = `700 20px ${MONO_FONT}`;
      const rightW = ctx.measureText(rightText).width;
      ctx.fillStyle = "#A1A9BD";
      ctx.fillText(rightText, width - pad - rightW, y);

      ctx.fillStyle = "#F7F8FB";
      ctx.font = `700 25px ${SANS_FONT}`;
      ctx.fillText(fitText(ctx, label, contentWidth - rightW - 64), pad + 48, y);

      ctx.fillStyle = "#171A24";
      ctx.fillRect(pad, y + 14, contentWidth, 16);
      ctx.fillStyle = color;
      ctx.fillRect(pad, y + 14, Math.max(18, (contentWidth * ws.sharePercent) / 100), 16);
    });
  } else if (cardId === "card-6") {
    ctx.fillStyle = "#F7F8FB";
    ctx.font = `900 54px ${SANS_FONT}`;
    ctx.fillText("Your longest session", pad, bodyTop + 34);

    const byTime = report.longestSession.byElapsedTime.value;
    const bySteps = report.longestSession.byStepCount.value;
    const tileW = (contentWidth - 20) / 2;
    const tileH = isSquare ? 220 : 250;

    drawSolidTile(pad, bodyTop + 88, tileW, tileH, {
      label: "Longest Elapsed Span",
      val: byTime?.elapsedMs ? formatDurationMs(byTime.elapsedMs) : "Unavailable",
      sub: byTime ? `${byTime.anonymizedTitle} · ${byTime.steps} steps` : undefined,
      solidBg: "#FFB800"
    });
    drawSolidTile(pad + tileW + 20, bodyTop + 88, tileW, tileH, {
      label: "Most Recorded Steps",
      val: bySteps ? `${bySteps.steps} steps` : "Unavailable",
      sub: bySteps ? bySteps.anonymizedTitle : undefined,
      solidBg: "#FF4D6D"
    });

    const noteY = bodyTop + 88 + tileH + 36;
    ctx.fillStyle = "#11131A";
    ctx.fillRect(pad, noteY, contentWidth, 120);
    ctx.fillStyle = "#FFB800";
    ctx.fillRect(pad, noteY, 6, 120);
    ctx.fillStyle = "#A1A9BD";
    ctx.font = `500 22px ${SANS_FONT}`;
    drawWrappedText(
      ctx,
      "Measurement note: Elapsed span is the difference between first and last recorded event timestamp — not continuous active work.",
      pad + 26,
      noteY + 46,
      contentWidth - 52,
      34,
      3
    );
  } else if (cardId === "card-7") {
    ctx.fillStyle = "#F7F8FB";
    ctx.font = `900 54px ${SANS_FONT}`;
    ctx.fillText("What you worked on", pad, bodyTop + 34);

    const cats = (report.taskCategories.categories.value ?? []).slice(0, 6);
    const rowGap = isLandscape ? 78 : isSquare ? 82 : 98;
    cats.forEach((cat, i) => {
      const y = bodyTop + 112 + i * rowGap;
      if (y + 36 > footerTop) return;
      const color = BRAND_STRIPE[i % BRAND_STRIPE.length]!;

      ctx.fillStyle = color;
      ctx.fillRect(pad, y - 18, 16, 16);

      const rightText = `${formatPercent(cat.sharePercent)} (${cat.sessions})`;
      ctx.font = `700 21px ${MONO_FONT}`;
      const rightW = ctx.measureText(rightText).width;
      ctx.fillStyle = "#A1A9BD";
      ctx.fillText(rightText, width - pad - rightW, y);

      ctx.fillStyle = "#F7F8FB";
      ctx.font = `700 24px ${SANS_FONT}`;
      ctx.fillText(fitText(ctx, cat.label, contentWidth - rightW - 44), pad + 28, y);

      ctx.fillStyle = "#171A24";
      ctx.fillRect(pad, y + 14, contentWidth, 16);
      ctx.fillStyle = color;
      ctx.fillRect(pad, y + 14, Math.max(18, (contentWidth * cat.sharePercent) / 100), 16);
    });
  } else if (cardId === "card-8") {
    const arch = report.archetype.archetype.value;
    const archColor = arch?.accentColor ?? "#00E599";

    const bannerH = isLandscape ? 235 : 290;
    ctx.fillStyle = archColor;
    ctx.fillRect(pad, bodyTop + 16, contentWidth, bannerH);

    // Solid black top-left pill badge inside banner
    ctx.fillStyle = "#090A0E";
    ctx.fillRect(pad + 32, bodyTop + 44, 290, 34);
    ctx.fillStyle = "#F7F8FB";
    ctx.font = `800 15px ${MONO_FONT}`;
    ctx.fillText("YOUR DEVELOPER ARCHETYPE", pad + 46, bodyTop + 67);

    ctx.fillStyle = "#090A0E";
    ctx.font = `900 ${isLandscape ? 64 : 60}px ${SANS_FONT}`;
    const afterTitleY = drawWrappedText(
      ctx,
      arch ? arch.title : "Insufficient Data",
      pad + 32,
      bodyTop + 148,
      contentWidth - 64,
      68,
      2
    );

    ctx.font = `700 24px ${SANS_FONT}`;
    ctx.fillText(
      fitText(ctx, arch ? arch.subtitle : "Need at least 3 recorded sessions", contentWidth - 64),
      pad + 32,
      Math.min(bodyTop + bannerH - 24, afterTitleY + 20)
    );

    if (arch) {
      const descBoxY = bodyTop + bannerH + 34;
      ctx.fillStyle = "#11131A";
      ctx.fillRect(pad, descBoxY, contentWidth, isLandscape ? 120 : 165);
      ctx.fillStyle = archColor;
      ctx.fillRect(pad, descBoxY, 8, isLandscape ? 120 : 165);

      ctx.fillStyle = "#F7F8FB";
      ctx.font = `500 25px ${SANS_FONT}`;
      drawWrappedText(
        ctx,
        arch.description,
        pad + 30,
        descBoxY + 48,
        contentWidth - 60,
        38,
        3
      );

      const sigStartY = descBoxY + (isLandscape ? 150 : 196);
      const sigW = (contentWidth - 32) / Math.max(1, arch.signals.length);
      const sigH = 166;
      arch.signals.forEach((sig, i) => {
        const cleanLabel = sig.label.replace(/\s*\([^)]*\)\s*/g, "");
        drawSolidTile(pad + i * (sigW + 16), sigStartY, sigW, sigH, {
          label: cleanLabel,
          val: sig.value,
          accentTop: archColor
        });
      });

      // Bottom summary bar in tall Portrait layout
      const sumY = sigStartY + sigH + 26;
      const sumH = footerTop - sumY - 22;
      if (sumH >= 120 && !isLandscape) {
        const halfW = (contentWidth - 16) / 2;
        drawSolidTile(pad, sumY, halfW, Math.min(156, sumH), {
          label: "Total Sessions",
          val:
            report.summary.totalSessions.value !== null
              ? formatNumber(report.summary.totalSessions.value)
              : "—",
          sub: report.period.label,
          solidBg: "#00E599"
        });
        drawSolidTile(pad + halfW + 16, sumY, halfW, Math.min(156, sumH), {
          label: "Top Model",
          val: report.models.topModelByRequests.value?.displayName ?? "—",
          sub: report.models.topModelByRequests.value
            ? `${formatPercent(report.models.topModelByRequests.value.sharePercent)} of turns`
            : undefined,
          accentTop: "#3B82F6"
        });
      }
    }
  } else if (cardId === "card-9") {
    ctx.fillStyle = "#F7F8FB";
    ctx.font = `900 54px ${SANS_FONT}`;
    ctx.fillText("Your standout moments", pad, bodyTop + 34);

    const moments = report.standoutMoments.moments.slice(0, 4);
    if (moments.length === 0) {
      ctx.fillStyle = "#A1A9BD";
      ctx.font = `500 26px ${SANS_FONT}`;
      ctx.fillText("Not enough activity history to compute highlights.", pad, bodyTop + 120);
    } else {
      const boxH = isLandscape ? 124 : isSquare ? 126 : 148;
      const boxGap = 20;
      moments.forEach((m, i) => {
        const y = bodyTop + 84 + i * (boxH + boxGap);
        if (y + boxH > footerTop - 10) return;
        const color = BRAND_STRIPE[i % BRAND_STRIPE.length]!;

        ctx.fillStyle = "#11131A";
        ctx.fillRect(pad, y, contentWidth, boxH);
        ctx.strokeStyle = "#272B38";
        ctx.lineWidth = 1.5;
        ctx.strokeRect(pad, y, contentWidth, boxH);
        ctx.fillStyle = color;
        ctx.fillRect(pad, y, 8, boxH);

        ctx.fillStyle = color;
        ctx.font = `800 17px ${MONO_FONT}`;
        ctx.fillText(m.title.toUpperCase(), pad + 28, y + 34);

        ctx.fillStyle = "#F7F8FB";
        ctx.font = `900 34px ${MONO_FONT}`;
        ctx.fillText(fitText(ctx, m.headlineValue, contentWidth - 56), pad + 28, y + 78);

        ctx.fillStyle = "#A1A9BD";
        ctx.font = `500 19px ${SANS_FONT}`;
        ctx.fillText(fitText(ctx, m.detail, contentWidth - 56), pad + 28, y + boxH - 18);
      });
    }
  }

  // Footer rule & sharp badge
  ctx.strokeStyle = "#272B38";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(pad, footerTop);
  ctx.lineTo(width - pad, footerTop);
  ctx.stroke();

  ctx.fillStyle = "#A1A9BD";
  ctx.font = `700 16px ${MONO_FONT}`;
  const privacyTag =
    options.publicSafe || options.privacy.hideWorkspaceNames
      ? "MASKED PROJECTS"
      : "TITLES HIDDEN";
  const footerText = options.includeAttribution
    ? `ANTIGRAVITY-WRAPPED · 100% LOCAL · ${privacyTag}`
    : `100% LOCAL · ${privacyTag}`;
  ctx.fillText(footerText, pad, footerTop + 34);

  // Small 5-dot brand mark on bottom right
  BRAND_STRIPE.forEach((hex, idx) => {
    ctx.fillStyle = hex;
    ctx.fillRect(width - pad - (BRAND_STRIPE.length - idx) * 18, footerTop + 20, 12, 12);
  });
}

export async function renderCardBlob(
  cardId: Exclude<CardId, "card-10">,
  report: WrappedReport,
  aspect: ExportAspect,
  options: CardRenderOptions,
  mimeType: "image/png" | "image/jpeg" = "image/png"
): Promise<{ blob: Blob; width: number; height: number }> {
  const canvas = document.createElement("canvas");
  renderCardToCanvas(canvas, cardId, report, aspect, options);
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => {
        if (b) resolve(b);
        else reject(new Error("Failed to encode canvas export"));
      },
      mimeType,
      0.94
    );
  });
  return { blob, width: canvas.width, height: canvas.height };
}
