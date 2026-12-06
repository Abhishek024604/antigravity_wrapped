import { useCallback, useEffect, useRef, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Info,
  LayoutGrid,
  Maximize2,
  RotateCcw,
  Share2,
  ShieldCheck
} from "lucide-react";
import type { WrappedReport } from "@agy-wrapped/shared";
import { fetchWrappedReport } from "./api.js";
import { PrivacyDrawer } from "./components/PrivacyDrawer.js";
import { ProvenanceModal } from "./components/ProvenanceModal.js";
import { StoryCardView } from "./stories/Cards.js";
import type { UserPrivacySettings, ViewMode } from "./types.js";

const TOTAL_CARDS = 10;

const CARD_SHORT_TITLES = [
  "Opening",
  "Numbers",
  "Rhythm",
  "Models",
  "Projects",
  "Longest",
  "Topics",
  "Archetype",
  "Moments",
  "Share"
];

const PROGRESS_SOLID_COLORS = [
  "#00E599",
  "#3B82F6",
  "#00E599",
  "#8B5CF6",
  "#06B6D4",
  "#FFB800",
  "#FF4D6D",
  "#8B5CF6",
  "#FFB800",
  "#00E599"
];

export function App() {
  const [report, setReport] = useState<WrappedReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [activeCard, setActiveCard] = useState(0);
  const [viewMode, setViewMode] = useState<ViewMode>("story");
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const [provenanceOpen, setProvenanceOpen] = useState(false);

  const [privacy, setPrivacy] = useState<UserPrivacySettings>({
    hideWorkspaceNames: false,
    hideSessionTitles: true,
    workspaceAliases: {},
    excludedWorkspaceIds: [],
    customFrom: "",
    customTo: ""
  });

  const touchStartX = useRef<number | null>(null);

  const loadReport = useCallback(
    async (excluded: string[], from: string, to: string) => {
      setLoading(true);
      setError(null);
      try {
        const data = await fetchWrappedReport({
          excludeWorkspaces: excluded,
          from: from || undefined,
          to: to || undefined
        });
        setReport(data);
        setPrivacy((prev) => ({
          ...prev,
          customFrom: from || data.period.from,
          customTo: to || data.period.to
        }));
      } catch (err) {
        setError((err as Error).message);
      } finally {
        setLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    void loadReport([], "", "");
  }, [loadReport]);

  const goNext = useCallback(() => {
    setActiveCard((prev) => Math.min(TOTAL_CARDS - 1, prev + 1));
  }, []);

  const goPrev = useCallback(() => {
    setActiveCard((prev) => Math.max(0, prev - 1));
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT")
      ) {
        if (e.key === "Escape") {
          target.blur();
        }
        return;
      }

      if (e.key === "Escape") {
        if (privacyOpen) {
          setPrivacyOpen(false);
          return;
        }
        if (provenanceOpen) {
          setProvenanceOpen(false);
          return;
        }
        setViewMode((prev) => (prev === "story" ? "overview" : "story"));
        return;
      }

      if (privacyOpen || provenanceOpen || viewMode !== "story") return;

      if (e.key === "ArrowRight" || e.key === "ArrowDown") {
        e.preventDefault();
        goNext();
      } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
        e.preventDefault();
        goPrev();
      } else if (e.key === "Home") {
        e.preventDefault();
        setActiveCard(0);
      } else if (e.key === "End") {
        e.preventDefault();
        setActiveCard(TOTAL_CARDS - 1);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [goNext, goPrev, privacyOpen, provenanceOpen, viewMode]);

  if (loading && !report) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#090A0E] p-6">
        <div className="border-2 border-[#272B38] bg-[#11131A] p-8 text-center space-y-3">
          <div className="font-mono-tabular text-xs font-extrabold uppercase tracking-[0.25em] text-[#00E599]">
            Antigravity Wrapped
          </div>
          <p className="text-sm text-[#A1A9BD]">Loading local analytics report...</p>
        </div>
      </div>
    );
  }

  if (error && !report) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#090A0E] p-6">
        <div className="max-w-md rounded-[2px] border-2 border-[#FF4D6D] bg-[#11131A] p-6 space-y-3">
          <h1 className="text-lg font-black uppercase text-[#F7F8FB]">Unable to load Wrapped</h1>
          <p className="text-sm text-[#A1A9BD]">{error}</p>
          <p className="text-xs text-[#6C7489]">
            Start the local experience using <code className="text-[#00E599]">agy-wrapped</code>{" "}
            or <code className="text-[#00E599]">agy-wrapped --demo</code>.
          </p>
        </div>
      </div>
    );
  }

  if (!report) return null;

  return (
    <div className="min-h-screen bg-[#090A0E] text-[#F7F8FB] flex flex-col">
      {/* Top Bar & Progress Indicator */}
      <header className="sticky top-0 z-30 border-b-2 border-[#272B38] bg-[#090A0E]">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="rounded-[2px] bg-[#00E599] px-2.5 py-1 font-mono-tabular text-xs font-black tracking-[0.16em] uppercase text-[#090A0E]">
              AGY WRAPPED · {report.period.label}
            </span>
            {report.isDemo && (
              <span className="rounded-[2px] bg-[#FFB800] px-2 py-1 text-[10px] font-black font-mono-tabular uppercase text-[#090A0E]">
                DEMO
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setViewMode((v) => (v === "story" ? "overview" : "story"))}
              className="inline-flex items-center gap-1.5 rounded-[2px] border border-[#272B38] bg-[#11131A] hover:border-[#F7F8FB] px-3 py-1.5 text-xs font-bold text-[#F7F8FB] transition cursor-pointer"
              aria-label={
                viewMode === "story" ? "Switch to overview layout" : "Switch to story mode"
              }
            >
              {viewMode === "story" ? (
                <>
                  <LayoutGrid className="w-3.5 h-3.5" /> Overview
                </>
              ) : (
                <>
                  <Maximize2 className="w-3.5 h-3.5" /> Story Mode
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => setPrivacyOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-[2px] border border-[#00E599] bg-[#11131A] hover:bg-[#00E599] hover:text-[#090A0E] px-3 py-1.5 text-xs font-bold text-[#00E599] transition cursor-pointer"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              Privacy
              {privacy.excludedWorkspaceIds.length > 0 && (
                <span className="bg-[#FFB800] text-[#090A0E] px-1.5 text-[10px] font-black">
                  {privacy.excludedWorkspaceIds.length}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setProvenanceOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-[2px] border border-[#272B38] bg-[#11131A] hover:border-[#3B82F6] hover:text-[#3B82F6] px-3 py-1.5 text-xs font-bold text-[#F7F8FB] transition cursor-pointer"
            >
              <Info className="w-3.5 h-3.5" /> Data Info
            </button>

            {viewMode === "story" && activeCard < TOTAL_CARDS - 1 && (
              <button
                type="button"
                onClick={() => setActiveCard(TOTAL_CARDS - 1)}
                className="hidden sm:inline-flex items-center gap-1.5 rounded-[2px] bg-[#3B82F6] hover:bg-[#60A5FA] px-3 py-1.5 text-xs font-black uppercase tracking-wider text-[#090A0E] transition cursor-pointer"
              >
                <Share2 className="w-3.5 h-3.5" /> Export
              </button>
            )}
          </div>
        </div>

        {viewMode === "story" && (
          <nav
            aria-label="Story progress"
            className="mx-auto max-w-5xl px-4 sm:px-6 pb-2.5 grid grid-cols-10 gap-1.5"
          >
            {CARD_SHORT_TITLES.map((title, idx) => {
              const color = PROGRESS_SOLID_COLORS[idx] ?? "#00E599";
              const isActive = idx === activeCard;
              const isDone = idx < activeCard;
              return (
                <button
                  key={title}
                  type="button"
                  onClick={() => setActiveCard(idx)}
                  aria-label={`Card ${idx + 1}: ${title}`}
                  aria-current={isActive ? "step" : undefined}
                  title={`${idx + 1}. ${title}`}
                  className="group py-1 cursor-pointer focus:outline-none"
                >
                  <div
                    className="h-1.5 transition-all"
                    style={{
                      backgroundColor: isActive
                        ? color
                        : isDone
                          ? "#00E599"
                          : "#272B38"
                    }}
                  />
                </button>
              );
            })}
          </nav>
        )}
      </header>

      {/* Main Content */}
      {viewMode === "story" ? (
        <main
          className="flex-1 mx-auto w-full max-w-5xl px-4 sm:px-6 py-6 sm:py-10 flex flex-col justify-between gap-6"
          onTouchStart={(e) => {
            touchStartX.current = e.changedTouches[0]?.clientX ?? null;
          }}
          onTouchEnd={(e) => {
            if (touchStartX.current === null) return;
            const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
            const delta = endX - touchStartX.current;
            touchStartX.current = null;
            if (delta < -50) goNext();
            else if (delta > 50) goPrev();
          }}
        >
          <section key={activeCard} className="story-card-enter">
            <StoryCardView
              cardIndex={activeCard}
              report={report}
              privacy={privacy}
              onStart={activeCard === 0 ? goNext : undefined}
              onOpenProvenance={() => setProvenanceOpen(true)}
            />
          </section>

          <footer className="flex flex-wrap items-center justify-between gap-4 border-t-2 border-[#272B38] pt-4">
            <div className="flex items-center gap-2 text-xs font-bold font-mono-tabular text-[#A1A9BD]">
              <span className="bg-[#171A24] border border-[#272B38] px-2 py-1 text-[#F7F8FB]">
                {String(activeCard + 1).padStart(2, "0")} / {TOTAL_CARDS}
              </span>
              <span className="hidden sm:inline uppercase tracking-wider">
                {CARD_SHORT_TITLES[activeCard]} · ← / → OR SWIPE
              </span>
            </div>

            <div className="flex items-center gap-2">
              {activeCard > 0 && (
                <button
                  type="button"
                  onClick={() => setActiveCard(0)}
                  className="inline-flex items-center gap-1.5 rounded-[2px] border border-[#272B38] bg-[#11131A] px-3 py-2 text-xs font-bold text-[#A1A9BD] hover:text-white hover:border-[#3A4054] cursor-pointer"
                  aria-label="Replay from beginning"
                >
                  <RotateCcw className="w-3.5 h-3.5" /> Replay
                </button>
              )}

              <button
                type="button"
                onClick={goPrev}
                disabled={activeCard === 0}
                className="inline-flex items-center gap-1 rounded-[2px] border border-[#3A4054] bg-[#171A24] hover:bg-[#272B38] disabled:opacity-35 px-4 py-2 text-sm font-bold text-[#F7F8FB] transition cursor-pointer disabled:cursor-not-allowed"
              >
                <ChevronLeft className="w-4 h-4" /> Previous
              </button>

              <button
                type="button"
                onClick={goNext}
                disabled={activeCard === TOTAL_CARDS - 1}
                className="inline-flex items-center gap-1 rounded-[2px] bg-[#00E599] hover:bg-[#33ECB0] disabled:opacity-35 px-4 py-2 text-sm font-black uppercase tracking-wider text-[#090A0E] transition cursor-pointer disabled:cursor-not-allowed"
              >
                Next <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </footer>
        </main>
      ) : (
        <main className="mx-auto w-full max-w-5xl px-4 sm:px-6 py-8 space-y-12">
          {Array.from({ length: TOTAL_CARDS }, (_, idx) => (
            <section
              key={idx}
              className="rounded-[2px] border-2 border-[#272B38] bg-[#0C0E14] p-6 sm:p-8"
            >
              <StoryCardView
                cardIndex={idx}
                report={report}
                privacy={privacy}
                onOpenProvenance={() => setProvenanceOpen(true)}
              />
            </section>
          ))}
        </main>
      )}

      <PrivacyDrawer
        open={privacyOpen}
        onClose={() => setPrivacyOpen(false)}
        report={report}
        settings={privacy}
        onChangeSettings={setPrivacy}
        onApplyFilters={(excluded, from, to) => {
          void loadReport(excluded, from, to);
        }}
      />

      <ProvenanceModal
        open={provenanceOpen}
        onClose={() => setProvenanceOpen(false)}
        report={report}
      />
    </div>
  );
}
