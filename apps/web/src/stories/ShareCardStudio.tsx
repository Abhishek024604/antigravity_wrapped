import { useEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  FileJson,
  FileText,
  Image as ImageIcon,
  Share2,
  ShieldCheck
} from "lucide-react";
import {
  formatCompactNumber,
  formatNumber,
  formatShortDateRange,
  sanitizeReportForPublicExport,
  type CardId,
  type ExportAspect,
  type WrappedReport
} from "@agy-wrapped/shared";
import { requestValidatedExport } from "../api.js";
import {
  EXPORT_CARD_OPTIONS,
  renderCardBlob,
  renderCardToCanvas
} from "../export/cardRenderer.js";
import { buildPdfFromJpegPages, type PdfImagePage } from "../export/pdfWriter.js";
import type { UserPrivacySettings } from "../types.js";

interface ShareCardStudioProps {
  report: WrappedReport;
  privacy: UserPrivacySettings;
}

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function ShareCardStudio({ report, privacy }: ShareCardStudioProps) {
  const [selectedCard, setSelectedCard] = useState<Exclude<CardId, "card-10">>("card-2");
  const [aspect, setAspect] = useState<ExportAspect>("portrait");
  const [maskProjectNames, setMaskProjectNames] = useState<boolean>(privacy.hideWorkspaceNames);
  const [includeAttribution, setIncludeAttribution] = useState<boolean>(true);
  const [exporting, setExporting] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [copiedCaption, setCopiedCaption] = useState(false);

  const defaultCaption = useMemo(() => {
    const sessions = report.summary.totalSessions.value;
    const days = report.summary.activeDays.value;
    const topModel = report.models.topModelByRequests.value?.displayName;
    const arch = report.archetype.archetype.value?.title;
    const tokens = report.summary.tokens.totalRecordedTokens.value;
    const windowStr = formatShortDateRange(
      report.observedCoverage.earliestDate,
      report.observedCoverage.latestDate
    );
    const tokCov =
      report.summary.tokens.totalRecordedTokens.provenance.measuredSessions !== undefined &&
      report.summary.tokens.totalRecordedTokens.provenance.totalSessions !== undefined &&
      report.summary.tokens.totalRecordedTokens.provenance.measuredSessions <
        report.summary.tokens.totalRecordedTokens.provenance.totalSessions
        ? ` across ${report.summary.tokens.totalRecordedTokens.provenance.measuredSessions}/${report.summary.tokens.totalRecordedTokens.provenance.totalSessions} sessions with telemetry`
        : "";

    const parts = [
      `My ${report.period.label} Antigravity Wrapped${windowStr ? ` (${windowStr})` : ""}:`,
      arch ? `Archetype: ${arch}.` : null,
      sessions !== null ? `${formatNumber(sessions)} sessions` : null,
      days !== null ? `across ${formatNumber(days)} active days` : null,
      tokens !== null ? `(${formatCompactNumber(tokens)} recorded tokens${tokCov})` : null,
      topModel ? `Top model: ${topModel}.` : null,
      "Generated 100% locally — https://github.com/Abhishek024604/antigravity_wrapped"
    ].filter(Boolean);
    return parts.join(" ");
  }, [report]);

  const [caption, setCaption] = useState(defaultCaption);
  useEffect(() => {
    setCaption(defaultCaption);
  }, [defaultCaption]);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    setMaskProjectNames(privacy.hideWorkspaceNames);
  }, [privacy.hideWorkspaceNames]);

  useEffect(() => {
    if (!canvasRef.current) return;
    renderCardToCanvas(canvasRef.current, selectedCard, report, aspect, {
      publicSafe: maskProjectNames,
      includeAttribution,
      privacy
    });
  }, [selectedCard, report, aspect, maskProjectNames, includeAttribution, privacy]);

  const handleDownloadPng = async () => {
    setExporting("png");
    setStatusMessage(null);
    try {
      const hideNames = maskProjectNames || privacy.hideWorkspaceNames;
      const validated = await requestValidatedExport({
        cardId: selectedCard,
        format: "png",
        aspect,
        publicSafe: hideNames,
        hideWorkspaceNames: hideNames,
        hideSessionTitles: privacy.hideSessionTitles,
        includeAttribution,
        workspaceAliases: privacy.workspaceAliases
      });

      const { blob } = await renderCardBlob(
        selectedCard,
        validated.report,
        aspect,
        { publicSafe: hideNames, includeAttribution, privacy },
        "image/png"
      );
      triggerDownload(
        blob,
        `antigravity-wrapped-${report.period.label}-${selectedCard}-${aspect}.png`
      );
      setStatusMessage(`Exported ${selectedCard} (${aspect}) PNG.`);
    } catch (err) {
      setStatusMessage((err as Error).message);
    } finally {
      setExporting(null);
    }
  };

  const handleDownloadPdf = async () => {
    setExporting("pdf");
    setStatusMessage(null);
    try {
      const hideNames = maskProjectNames || privacy.hideWorkspaceNames;
      const validated = await requestValidatedExport({
        cardId: "all",
        format: "pdf",
        aspect,
        publicSafe: hideNames,
        hideWorkspaceNames: hideNames,
        hideSessionTitles: privacy.hideSessionTitles,
        includeAttribution,
        workspaceAliases: privacy.workspaceAliases
      });

      const pages: PdfImagePage[] = [];
      for (const opt of EXPORT_CARD_OPTIONS) {
        const { blob, width, height } = await renderCardBlob(
          opt.id,
          validated.report,
          aspect,
          { publicSafe: hideNames, includeAttribution, privacy },
          "image/jpeg"
        );
        const buf = new Uint8Array(await blob.arrayBuffer());
        pages.push({ jpegBytes: buf, width, height });
      }

      const pdfBlob = buildPdfFromJpegPages(pages);
      triggerDownload(
        pdfBlob,
        `antigravity-wrapped-${report.period.label}-${aspect}.pdf`
      );
      setStatusMessage(`Exported ${pages.length}-page Wrapped PDF.`);
    } catch (err) {
      setStatusMessage((err as Error).message);
    } finally {
      setExporting(null);
    }
  };

  const handleDownloadJson = async () => {
    setExporting("json");
    setStatusMessage(null);
    try {
      const hideNames = maskProjectNames || privacy.hideWorkspaceNames;
      const validated = await requestValidatedExport({
        cardId: "all",
        format: "json",
        aspect,
        publicSafe: hideNames,
        hideWorkspaceNames: hideNames,
        hideSessionTitles: privacy.hideSessionTitles,
        includeAttribution,
        workspaceAliases: privacy.workspaceAliases
      });
      const safeData = sanitizeReportForPublicExport(validated.report, {
        hideWorkspaceNames: hideNames,
        hideSessionTitles: privacy.hideSessionTitles,
        workspaceAliases: privacy.workspaceAliases
      });
      const blob = new Blob([JSON.stringify(safeData, null, 2)], {
        type: "application/json"
      });
      triggerDownload(blob, `antigravity-wrapped-${report.period.label}.json`);
      setStatusMessage("Exported sanitized JSON report.");
    } catch (err) {
      setStatusMessage((err as Error).message);
    } finally {
      setExporting(null);
    }
  };

  const handleCopyCaption = async () => {
    try {
      await navigator.clipboard.writeText(caption);
      setCopiedCaption(true);
      setTimeout(() => setCopiedCaption(false), 1800);
    } catch {
      setStatusMessage("Clipboard copy unavailable in this browser context.");
    }
  };

  return (
    <div className="space-y-6">
      <div className="space-y-2 border-b-2 border-[#272B38] pb-4">
        <span className="inline-block rounded-[2px] bg-[#00E599] px-2.5 py-1 font-mono-tabular text-[11px] font-extrabold uppercase tracking-[0.18em] text-[#090A0E]">
          Card 10 · Export Studio
        </span>
        <h2 className="text-3xl sm:text-4xl font-black tracking-tight text-[#F7F8FB]">
          Preview &amp; Share Your Wrapped
        </h2>
        <p className="text-sm text-[#A1A9BD]">
          Inspect your exact share image before downloading. Nothing leaves your machine automatically.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[1.05fr_1fr] gap-6 items-start">
        {/* Live Preview Canvas */}
        <div className="rounded-[2px] border-2 border-[#272B38] bg-[#11131A] p-4 flex flex-col items-center gap-3">
          <div className="w-full flex items-center justify-between text-xs text-[#A1A9BD] border-b border-[#272B38] pb-2">
            <span className="font-mono-tabular font-bold uppercase tracking-wider text-[#F7F8FB]">
              Live Export Preview
            </span>
            <span className="font-mono-tabular bg-[#171A24] border border-[#272B38] px-2 py-0.5 text-[#00E599] font-bold">
              {aspect === "portrait"
                ? "1080 × 1350 (LinkedIn)"
                : aspect === "square"
                  ? "1080 × 1080 (Square)"
                  : "1920 × 1080 (Landscape)"}
            </span>
          </div>
          <div className="w-full flex justify-center items-center overflow-hidden bg-[#090A0E] border border-[#272B38] p-3">
            <canvas
              ref={canvasRef}
              aria-label="Live share card export preview"
              className="max-h-[440px] w-auto max-w-full border border-[#272B38]"
            />
          </div>
        </div>

        {/* Controls & Download Actions */}
        <div className="space-y-4">
          <div className="rounded-[2px] border border-[#272B38] bg-[#11131A] p-4 space-y-4">
            <div className="space-y-1.5">
              <label
                htmlFor="export-card-select"
                className="block text-xs font-bold font-mono-tabular uppercase tracking-wider text-[#A1A9BD]"
              >
                Card to Preview / Export as PNG
              </label>
              <select
                id="export-card-select"
                value={selectedCard}
                onChange={(e) =>
                  setSelectedCard(e.target.value as Exclude<CardId, "card-10">)
                }
                className="w-full rounded-[2px] border border-[#3A4054] bg-[#090A0E] px-3 py-2.5 text-sm font-semibold text-[#F7F8FB]"
              >
                {EXPORT_CARD_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <span className="block text-xs font-bold font-mono-tabular uppercase tracking-wider text-[#A1A9BD]">
                Format Dimensions
              </span>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: "portrait", label: "Portrait", dim: "1080×1350" },
                    { id: "square", label: "Square", dim: "1080×1080" },
                    { id: "landscape", label: "Landscape", dim: "1920×1080" }
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setAspect(item.id)}
                    className={`rounded-[2px] border px-3 py-2 text-left transition cursor-pointer ${
                      aspect === item.id
                        ? "border-[#00E599] bg-[#00E599] text-[#090A0E]"
                        : "border-[#272B38] bg-[#171A24] text-[#A1A9BD] hover:border-[#3A4054]"
                    }`}
                  >
                    <div className="text-xs font-extrabold uppercase">{item.label}</div>
                    <div className="text-[11px] font-mono-tabular font-semibold opacity-90">
                      {item.dim}
                    </div>
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2.5 pt-1 border-t border-[#272B38]">
              <label className="flex items-center justify-between gap-2 text-sm cursor-pointer pt-2">
                <span className="inline-flex items-center gap-2 font-medium text-[#F7F8FB]">
                  <ShieldCheck className="w-4 h-4 text-[#00E599]" />
                  Mask project names (show Project A, B…)
                </span>
                <input
                  type="checkbox"
                  checked={maskProjectNames}
                  onChange={(e) => setMaskProjectNames(e.target.checked)}
                  className="h-4 w-4 accent-[#00E599]"
                />
              </label>

              <label className="flex items-center justify-between gap-2 text-sm cursor-pointer">
                <span className="text-[#A1A9BD]">Include project attribution footer</span>
                <input
                  type="checkbox"
                  checked={includeAttribution}
                  onChange={(e) => setIncludeAttribution(e.target.checked)}
                  className="h-4 w-4 accent-[#00E599]"
                />
              </label>
            </div>
          </div>

          {/* Caption editor */}
          <div className="rounded-[2px] border border-[#272B38] bg-[#11131A] p-4 space-y-2">
            <div className="flex items-center justify-between">
              <label
                htmlFor="social-caption-input"
                className="text-xs font-bold font-mono-tabular uppercase tracking-wider text-[#A1A9BD]"
              >
                Suggested Social Caption
              </label>
              <button
                type="button"
                onClick={handleCopyCaption}
                className="inline-flex items-center gap-1.5 rounded-[2px] border border-[#3A4054] bg-[#171A24] px-2.5 py-1 text-xs font-bold text-[#F7F8FB] hover:bg-[#F7F8FB] hover:text-[#090A0E] transition cursor-pointer"
              >
                {copiedCaption ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-[#00E599]" /> Copied
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" /> Copy
                  </>
                )}
              </button>
            </div>
            <textarea
              id="social-caption-input"
              rows={3}
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              className="w-full rounded-[2px] border border-[#272B38] bg-[#090A0E] p-2.5 text-xs text-[#F7F8FB] leading-relaxed"
            />
          </div>

          {/* Download buttons */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <button
              type="button"
              disabled={exporting !== null}
              onClick={handleDownloadPng}
              className="inline-flex items-center justify-center gap-2 rounded-[2px] bg-[#00E599] hover:bg-[#33ECB0] disabled:opacity-50 px-4 py-3 text-sm font-black uppercase tracking-wider text-[#090A0E] transition cursor-pointer"
            >
              <ImageIcon className="w-4 h-4" />
              {exporting === "png" ? "Rendering..." : "Download PNG"}
            </button>

            <button
              type="button"
              disabled={exporting !== null}
              onClick={handleDownloadPdf}
              className="inline-flex items-center justify-center gap-2 rounded-[2px] bg-[#3B82F6] hover:bg-[#60A5FA] disabled:opacity-50 px-4 py-3 text-sm font-black uppercase tracking-wider text-[#090A0E] transition cursor-pointer"
            >
              <FileText className="w-4 h-4" />
              {exporting === "pdf" ? "Building..." : "Full PDF"}
            </button>

            <button
              type="button"
              disabled={exporting !== null}
              onClick={handleDownloadJson}
              className="inline-flex items-center justify-center gap-2 rounded-[2px] border border-[#3A4054] bg-[#171A24] hover:bg-[#F7F8FB] hover:text-[#090A0E] disabled:opacity-50 px-4 py-3 text-sm font-bold uppercase tracking-wider text-[#F7F8FB] transition cursor-pointer"
            >
              <FileJson className="w-4 h-4" />
              JSON
            </button>
          </div>

          {/* 1-click social share launchers */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => {
                const tweetUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(caption)}`;
                window.open(tweetUrl, "_blank", "noopener,noreferrer");
                setStatusMessage("Opened X composer — attach your exported PNG card!");
              }}
              className="inline-flex items-center justify-center gap-2 rounded-[2px] border border-[#3B82F6] bg-[#171A24] hover:bg-[#3B82F6] text-[#93C5FD] hover:text-[#090A0E] px-4 py-2.5 text-xs font-black uppercase tracking-wider transition cursor-pointer"
            >
              <Share2 className="w-3.5 h-3.5" />
              Post on X
            </button>

            <button
              type="button"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(caption);
                } catch {
                  // Ignore clipboard failure
                }
                const liUrl = `https://www.linkedin.com/feed/?shareActive=true&mini=true&text=${encodeURIComponent(caption)}`;
                window.open(liUrl, "_blank", "noopener,noreferrer");
                setStatusMessage("Copied caption & opened LinkedIn — attach your 1080×1350 PNG!");
              }}
              className="inline-flex items-center justify-center gap-2 rounded-[2px] border border-[#00E599] bg-[#171A24] hover:bg-[#00E599] text-[#00E599] hover:text-[#090A0E] px-4 py-2.5 text-xs font-black uppercase tracking-wider transition cursor-pointer"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              Share on LinkedIn
            </button>
          </div>

          {statusMessage && (
            <p className="inline-flex items-center gap-1.5 bg-[#00E599] text-[#090A0E] px-3 py-1.5 text-xs font-bold font-mono-tabular">
              <Download className="w-3.5 h-3.5" /> {statusMessage}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
