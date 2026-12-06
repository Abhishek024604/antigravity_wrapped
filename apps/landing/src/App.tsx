import { useEffect, useState } from "react";
import {
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  Eye,
  Flame,
  Lock,
  Play,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Terminal,
  Zap
} from "lucide-react";

type ShellTab = "powershell" | "unix" | "demo";
type PreviewTab = "numbers" | "rhythm" | "models" | "archetype";

interface ArchetypeSample {
  title: string;
  subtitle: string;
  color: string;
  darkText?: boolean;
  signals: Array<{ label: string; value: string }>;
}

const ARCHETYPES: ArchetypeSample[] = [
  {
    title: "The Midnight Experimenter",
    subtitle: "Peak momentum after dark",
    color: "#4285F4",
    signals: [
      { label: "Late-night events", value: "25.3%" },
      { label: "Longest streak", value: "14 days" },
      { label: "Models explored", value: "4" }
    ]
  },
  {
    title: "The Debugging Detective",
    subtitle: "Zero tolerance for elusive edge cases",
    color: "#EA4335",
    signals: [
      { label: "Debugging share", value: "38.4%" },
      { label: "Testing share", value: "21.0%" },
      { label: "Tools / session", value: "6.8" }
    ]
  },
  {
    title: "The Parallel Builder",
    subtitle: "Shipping across multiple codebases",
    color: "#34A853",
    signals: [
      { label: "Workspaces", value: "6" },
      { label: "Total sessions", value: "120" },
      { label: "Tools / session", value: "5.4" }
    ]
  },
  {
    title: "The Rapid Prototyper",
    subtitle: "Idea to working build in record time",
    color: "#FBBC04",
    darkText: true,
    signals: [
      { label: "Longest streak", value: "19 days" },
      { label: "Coding share", value: "44.2%" },
      { label: "Active days", value: "84" }
    ]
  }
];

const SIM_STEPS = [
  "PS C:\\Users\\dev> node apps/cli/dist/index.js",
  "",
  "  ANTIGRAVITY WRAPPED",
  "",
  "  Checking your Antigravity installation (read-only, local only)...",
  "  ✓ Installation detected (~/.gemini/antigravity & antigravity-ide)",
  "  ✓ Conversation stores found (2 supported)",
  "  ✓ Read-only scan complete (56 unique sessions · 2026-01-05 → 2026-12-06)",
  "  ✓ Analytics generated",
  "",
  "  Your 2026 Wrapped is ready.",
  "  Local URL: http://127.0.0.1:4317",
  "  Bound to 127.0.0.1 only · Press Ctrl+C to exit."
];

const FAQS = [
  {
    q: "Does Antigravity Wrapped upload my code or prompts anywhere?",
    a: "Never. Everything runs on your own machine via PowerShell/Node.js. Transcripts are streamed read-only, raw conversation text is discarded immediately in memory, and the local UI server binds strictly to 127.0.0.1 with zero external telemetry or remote fonts.",
    color: "#4285F4"
  },
  {
    q: "Why do I open PowerShell instead of uploading files to this website?",
    a: "Because your Antigravity conversation history lives privately inside your local ~/.gemini/ directories. Running one PowerShell command locally ensures your private prompts and repositories never touch a third-party server.",
    color: "#34A853"
  },
  {
    q: "What if older Antigravity sessions lack token counts or model names?",
    a: "Antigravity Wrapped tracks exact metric provenance and observed date windows per feature. If token telemetry was only logged in newer sessions (for example, 11 of 56 sessions), the app labels the exact session count and covered dates rather than guessing or padding zeros.",
    color: "#FBBC04"
  },
  {
    q: "Is this an official Google product?",
    a: "No. Antigravity Wrapped is an unofficial, MIT-licensed open-source community project built for Google Antigravity users, and is not affiliated with or endorsed by Google.",
    color: "#EA4335"
  }
];

function CopyButton({ text, label = "Copy" }: { text: string; label?: string }) {
  const [copied, setCopied] = useState(false);

  const onCopy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard fallback ignored
    }
  };

  return (
    <button
      type="button"
      onClick={onCopy}
      className={`inline-flex items-center gap-1.5 rounded-[4px] border px-3 py-1.5 text-xs font-medium transition cursor-pointer ${copied
        ? "border-[#34A853] bg-[#34A853] text-white"
        : "border-[#DADCE0] bg-white text-[#202124] hover:bg-[#F8F9FA]"
        }`}
    >
      {copied ? (
        <>
          <Check className="w-3.5 h-3.5" /> Copied!
        </>
      ) : (
        <>
          <Copy className="w-3.5 h-3.5 text-[#5F6368]" /> {label}
        </>
      )}
    </button>
  );
}

export function App() {
  const [shellTab, setShellTab] = useState<ShellTab>("powershell");
  const [previewTab, setPreviewTab] = useState<PreviewTab>("numbers");
  const [modelDenominator, setModelDenominator] = useState<"requests" | "tokens">("requests");
  const [archetypeIdx, setArchetypeIdx] = useState(0);
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [simVisibleCount, setSimVisibleCount] = useState<number>(SIM_STEPS.length);
  const [simRunning, setSimRunning] = useState(false);
  const [heroCopied, setHeroCopied] = useState(false);

  const psStep1 =
    "Set-Location $HOME; if (!(Test-Path antigravity_wrapped\\.git)) { git clone https://github.com/Abhishek024604/antigravity_wrapped.git }; if (Test-Path antigravity_wrapped\\package.json) { Set-Location antigravity_wrapped; pnpm install; if ($? -and ($LASTEXITCODE -eq 0)) { pnpm build } }";

  const unixStep1 =
    "cd ~ && { [ -d antigravity_wrapped/.git ] || git clone https://github.com/Abhishek024604/antigravity_wrapped.git; } && cd antigravity_wrapped && pnpm install && pnpm build";

  const psEnterRepo =
    'if (!(Test-Path package.json) -and (Test-Path "$HOME\\antigravity_wrapped\\package.json")) { Set-Location "$HOME\\antigravity_wrapped" }';

  const step1Cmd = shellTab === "powershell" ? psStep1 : unixStep1;
  const step2Cmd =
    shellTab === "demo"
      ? `${psEnterRepo}; if (Test-Path apps\\cli\\dist\\index.js) { node apps/cli/dist/index.js --demo } else { Write-Host "Run Step 1 first to clone and build." -ForegroundColor Yellow }`
      : shellTab === "unix"
        ? "{ [ -f package.json ] || cd ~/antigravity_wrapped; } && node apps/cli/dist/index.js"
        : `${psEnterRepo}; if (Test-Path apps\\cli\\dist\\index.js) { node apps/cli/dist/index.js } else { Write-Host "Run Step 1 first to clone and build." -ForegroundColor Yellow }`;
  const step3Cmd =
    shellTab === "unix"
      ? "{ [ -f package.json ] || cd ~/antigravity_wrapped; } && node apps/cli/dist/index.js doctor"
      : `${psEnterRepo}; if (Test-Path apps\\cli\\dist\\index.js) { node apps/cli/dist/index.js doctor } else { Write-Host "Run Step 1 first to clone and build." -ForegroundColor Yellow }`;

  const primaryCommand =
    shellTab === "powershell"
      ? `${psStep1}; if ($? -and ($LASTEXITCODE -eq 0) -and (Test-Path apps\\cli\\dist\\index.js)) { node apps/cli/dist/index.js }`
      : shellTab === "unix"
        ? `${unixStep1} && node apps/cli/dist/index.js`
        : `${psEnterRepo}; node apps/cli/dist/index.js --demo`;

  const replayTerminal = () => {
    setSimVisibleCount(1);
    setSimRunning(true);
  };

  useEffect(() => {
    if (!simRunning) return;
    if (simVisibleCount >= SIM_STEPS.length) {
      setSimRunning(false);
      return;
    }
    const timer = setTimeout(() => {
      setSimVisibleCount((c) => c + 1);
    }, 160);
    return () => clearTimeout(timer);
  }, [simRunning, simVisibleCount]);

  const handleHeroCopy = async () => {
    try {
      await navigator.clipboard.writeText(primaryCommand);
      setHeroCopied(true);
      setTimeout(() => setHeroCopied(false), 2200);
    } catch {
      // Ignore clipboard failure
    }
  };

  const activeArchetype = ARCHETYPES[archetypeIdx]!;

  return (
    <div className="min-h-screen bg-white text-[#202124]">
      {/* Official Google 4-Color Top Accent Bar */}
      <div className="grid grid-cols-4 h-1.5 w-full sticky top-0 z-40">
        <div className="bg-[#4285F4]" />
        <div className="bg-[#EA4335]" />
        <div className="bg-[#FBBC04]" />
        <div className="bg-[#34A853]" />
      </div>

      {/* Header */}
      <header className="sticky top-1.5 z-30 border-b border-[#DADCE0] bg-white/95 backdrop-blur-sm">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 shrink-0">
            <span className="inline-flex items-center justify-center w-8 h-8 rounded-[4px] bg-[#EA4335] text-white font-bold shrink-0">
              <Terminal className="w-4 h-4" />
            </span>
            <span className="text-base sm:text-lg font-semibold tracking-tight text-[#202124] whitespace-nowrap">
              Antigravity{" "}
              <span className="text-[#4285F4]">W</span>
              <span className="text-[#EA4335]">r</span>
              <span className="text-[#FBBC04]">a</span>
              <span className="text-[#4285F4]">p</span>
              <span className="text-[#34A853]">p</span>
              <span className="text-[#EA4335]">e</span>
              <span className="text-[#4285F4]">d</span>
            </span>
            <span className="hidden sm:inline-flex items-center gap-1 rounded-[4px] border border-[#DADCE0] bg-[#F8F9FA] px-2 py-0.5 text-[11px] font-semibold text-[#202124]">
              <span className="w-1.5 h-1.5 rounded-full bg-[#34A853]" />
              2026
            </span>
          </div>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-[#5F6368]">
            <a href="#preview" className="hover:text-[#4285F4] transition">
              Interactive Preview
            </a>
            <a href="#powershell" className="hover:text-[#34A853] transition">
              Run in PowerShell
            </a>
            <a href="#privacy" className="hover:text-[#EA4335] transition">
              Privacy &amp; Provenance
            </a>
            <a href="#faq" className="hover:text-[#202124] transition">
              FAQ
            </a>
          </nav>

          <a
            href="#powershell"
            className="shrink-0 whitespace-nowrap inline-flex items-center gap-1.5 rounded-[4px] bg-[#1A73E8] hover:bg-[#1557B0] px-3 sm:px-4 py-2 text-xs sm:text-sm font-medium text-white shadow-xs transition"
          >
            <span className="sm:hidden">PowerShell</span>
            <span className="hidden sm:inline">Open in PowerShell</span>
            <ChevronRight className="w-4 h-4" />
          </a>
        </div>
      </header>

      {/* Hero Section */}
      <section className="g-dot-grid border-b border-[#DADCE0] overflow-hidden">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 py-14 sm:py-5 grid grid-cols-1 lg:grid-cols-[1.05fr_1fr] gap-10 items-center">
          <div className="space-y-6">
            <div className="inline-flex items-center gap-2.5 rounded-[4px] border border-[#DADCE0] bg-white px-3 py-1.5 text-xs font-semibold text-[#202124] shadow-2xs">
              <span className="flex items-center gap-1">
                <span className="w-2 h-2 bg-[#4285F4]" />
                <span className="w-2 h-2 bg-[#EA4335]" />
                <span className="w-2 h-2 bg-[#FBBC04]" />
                <span className="w-2 h-2 bg-[#34A853]" />
              </span>
              <span>100% Local-First · Read-Only · Zero Cloud Upload</span>
            </div>

            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight leading-[1.08] text-[#202124]">
              Your year with{" "}
              <span className="text-[#4285F4]">Antigravity</span>,{" "}
              <span className="relative inline-block pb-2">
                wrapped.
                <span className="absolute left-0 right-0 bottom-0 grid grid-cols-4 h-1.5">
                  <span className="bg-[#4285F4]" />
                  <span className="bg-[#EA4335]" />
                  <span className="bg-[#FBBC04]" />
                  <span className="bg-[#34A853]" />
                </span>
              </span>
            </h1>

            <p className="text-base sm:text-lg text-[#5F6368] leading-relaxed max-w-xl">
              Turn your local Google Antigravity history into a sharp, 10-card year-in-review
              story and LinkedIn-ready <span className="font-mono-tabular text-[#202124] font-semibold">1080×1350</span>{" "}
              exports. Run one command in <strong className="text-[#202124]">PowerShell</strong> — your code and prompts never leave your machine.
            </p>

            {/* Quick PowerShell Copy Bar */}
            <div className="rounded-[6px] border-2 border-[#202124] bg-white p-2 shadow-sm flex flex-wrap sm:flex-nowrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 px-2 min-w-0 overflow-hidden">
                <span className="shrink-0 rounded-[4px] bg-[#FBBC04] px-2 py-0.5 font-mono-tabular text-[11px] font-extrabold text-[#202124]">
                  PS&gt;
                </span>
                <code
                  title={primaryCommand}
                  className="font-mono-tabular text-xs sm:text-sm text-[#202124] truncate font-medium"
                >
                  {primaryCommand}
                </code>
              </div>
              <button
                type="button"
                onClick={handleHeroCopy}
                className={`shrink-0 inline-flex items-center gap-2 rounded-[4px] px-4 py-2.5 text-sm font-semibold transition cursor-pointer ${heroCopied
                  ? "bg-[#34A853] text-white"
                  : "bg-[#1A73E8] hover:bg-[#1557B0] text-white"
                  }`}
              >
                {heroCopied ? (
                  <>
                    <Check className="w-4 h-4" /> Copied! Paste in PowerShell
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4" /> Copy Setup Command
                  </>
                )}
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-4 text-xs font-medium text-[#5F6368]">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 bg-[#34A853]" /> Windows 10/11 PowerShell
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 bg-[#4285F4]" /> macOS &amp; Linux supported
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 bg-[#FBBC04]" /> Node.js 22.5+
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 bg-[#EA4335]" /> MIT Open Source
              </span>
            </div>
          </div>

          {/* Interactive Live PowerShell Simulator with Google 4-Color Architectural Frame */}
          <div className="relative">
            {/* Crisp offset geometric color blocks behind terminal */}
            <div className="hidden sm:block absolute -top-3 -right-3 w-24 h-24 bg-[#FBBC04] -z-0" />
            <div className="hidden sm:block absolute -bottom-3 -left-3 w-28 h-20 bg-[#34A853] -z-0" />

            <div className="relative z-10 rounded-[4px] border-2 border-[#202124] bg-[#202124] shadow-xl overflow-hidden text-[#E8EAED]">
              <div className="grid grid-cols-4 h-1 w-full">
                <div className="bg-[#4285F4]" />
                <div className="bg-[#EA4335]" />
                <div className="bg-[#FBBC04]" />
                <div className="bg-[#34A853]" />
              </div>

              <div className="flex items-center justify-between border-b border-[#3C4043] bg-[#17191C] px-4 py-2.5">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#EA4335]" />
                  <span className="w-2.5 h-2.5 rounded-full bg-[#FBBC04]" />
                  <span className="w-2.5 h-2.5 rounded-full bg-[#34A853]" />
                  <span className="ml-2 font-mono-tabular text-xs text-[#E8EAED] font-medium">
                    Windows PowerShell
                  </span>
                </div>

                <button
                  type="button"
                  onClick={replayTerminal}
                  className="inline-flex items-center gap-1.5 rounded-[4px] bg-[#4285F4] hover:bg-[#1A73E8] px-2.5 py-1 text-[11px] font-semibold text-white transition cursor-pointer"
                >
                  <Play className="w-3 h-3" /> Replay Run
                </button>
              </div>

              <div className="p-5 font-mono-tabular text-xs leading-relaxed min-h-[290px] space-y-1">
                {SIM_STEPS.slice(0, simVisibleCount).map((line, idx) => {
                  const isCheck = line.trim().startsWith("✓");
                  const isUrl = line.includes("http://127.0.0.1");
                  const isCmd = line.startsWith("PS ");
                  const isTitle = line.includes("ANTIGRAVITY WRAPPED");
                  return (
                    <div
                      key={idx}
                      className={
                        isCheck
                          ? "text-[#81C995]"
                          : isUrl
                            ? "text-[#8AB4F8] font-semibold"
                            : isCmd
                              ? "text-[#FDD663]"
                              : isTitle
                                ? "text-[#F28B82] font-bold tracking-wider"
                                : "text-[#E8EAED]"
                      }
                    >
                      {line || "\u00A0"}
                    </div>
                  );
                })}
              </div>

              <div className="border-t border-[#3C4043] bg-[#17191C] px-4 py-2.5 flex items-center justify-between text-[11px] text-[#9AA0A6]">
                <span>Binds exclusively to 127.0.0.1 · Token protected</span>
                <a
                  href="#preview"
                  className="text-[#8AB4F8] hover:underline font-medium inline-flex items-center gap-1"
                >
                  Try interactive preview <ChevronRight className="w-3 h-3" />
                </a>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Interactive Addictive Card Showcase */}
      <section id="preview" className="mx-auto max-w-6xl px-4 sm:px-6 py-16 space-y-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.16em] text-[#202124]">
              <span className="w-2.5 h-2.5 bg-[#4285F4]" />
              Interactive Preview · Synthetic 2026 Sample
            </div>
            <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-[#202124]">
              Click through what your terminal generates
            </h2>
            <p className="text-sm sm:text-base text-[#5F6368]">
              10 sharp editorial cards built from your local transcripts — complete with exact covered date windows, provenance badges, and instant PNG/PDF exports.
            </p>
          </div>

          <div className="flex flex-wrap gap-2" role="tablist" aria-label="Sample card tabs">
            {(
              [
                { id: "numbers", label: "02 · Year in Numbers", color: "#4285F4", darkText: false },
                { id: "rhythm", label: "03 · Work Rhythm", color: "#34A853", darkText: false },
                { id: "models", label: "04 · Model Mix", color: "#FBBC04", darkText: true },
                { id: "archetype", label: "08 · Archetype", color: "#EA4335", darkText: false }
              ] as const
            ).map((tab) => {
              const active = previewTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setPreviewTab(tab.id)}
                  className={`rounded-[4px] border px-3.5 py-2 text-xs font-bold transition cursor-pointer ${active
                    ? `${tab.darkText ? "text-[#202124]" : "text-white"} border-transparent shadow-xs`
                    : "border-[#DADCE0] bg-[#F8F9FA] text-[#5F6368] hover:text-[#202124]"
                    }`}
                  style={active ? { backgroundColor: tab.color } : undefined}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Interactive Dark Wrapped Stage inside Google 4-Color Frame */}
        <div className="rounded-[4px] border-2 border-[#202124] bg-[#090A0E] text-[#F7F8FB] overflow-hidden shadow-lg">
          <div className="grid grid-cols-4 h-2.5 w-full">
            <div className="bg-[#4285F4]" />
            <div className="bg-[#EA4335]" />
            <div className="bg-[#FBBC04]" />
            <div className="bg-[#34A853]" />
          </div>

          <div className="p-6 sm:p-10">
            {previewTab === "numbers" && (
              <div className="space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#272B38] pb-4">
                  <div>
                    <div className="font-mono-tabular text-xs text-[#4285F4] font-bold uppercase">
                      Covered window: 2026-01-05 → 2026-12-05 (335-day span)
                    </div>
                    <h3 className="text-2xl sm:text-3xl font-black mt-1">
                      Your year in numbers
                    </h3>
                  </div>
                  <span className="rounded-[2px] bg-[#34A853] text-[#090A0E] px-2.5 py-1 font-mono-tabular text-xs font-extrabold">
                    PROVENANCE VERIFIED
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div className="bg-[#34A853] text-[#090A0E] p-5 rounded-[2px]">
                    <div className="font-mono-tabular text-xs font-extrabold uppercase">
                      Total Sessions
                    </div>
                    <div className="font-mono-tabular text-4xl font-black mt-2">120</div>
                    <div className="text-xs font-semibold mt-1">8 duplicates collapsed</div>
                  </div>
                  <div className="bg-[#11131A] border border-[#272B38] border-t-4 border-t-[#4285F4] p-5 rounded-[2px]">
                    <div className="font-mono-tabular text-xs font-bold uppercase text-[#A1A9BD]">
                      Active Days
                    </div>
                    <div className="font-mono-tabular text-4xl font-black mt-2">80</div>
                    <div className="text-xs text-[#A1A9BD] mt-1">In local timezone</div>
                  </div>
                  <div className="bg-[#11131A] border border-[#272B38] border-t-4 border-t-[#EA4335] p-5 rounded-[2px]">
                    <div className="font-mono-tabular text-xs font-bold uppercase text-[#A1A9BD]">
                      Recorded Steps
                    </div>
                    <div className="font-mono-tabular text-4xl font-black mt-2">711</div>
                    <div className="text-xs text-[#A1A9BD] mt-1">274 prompts · 437 turns</div>
                  </div>
                  <div className="bg-[#FBBC04] text-[#090A0E] p-5 rounded-[2px]">
                    <div className="font-mono-tabular text-xs font-extrabold uppercase">
                      Recorded Tokens
                    </div>
                    <div className="font-mono-tabular text-4xl font-black mt-2">11.8M</div>
                    <div className="text-xs font-semibold mt-1">input + cache + output</div>
                  </div>
                </div>
              </div>
            )}

            {previewTab === "rhythm" && (
              <div className="space-y-6">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="bg-[#FBBC04] text-[#090A0E] p-5 rounded-[2px]">
                    <div className="inline-flex items-center gap-1.5 font-mono-tabular text-xs font-extrabold uppercase">
                      <Flame className="w-4 h-4" /> Longest Streak
                    </div>
                    <div className="font-mono-tabular text-4xl font-black mt-2">14 DAYS</div>
                    <div className="text-xs font-semibold mt-1">2026-05-04 → 2026-05-17</div>
                  </div>
                  <div className="bg-[#34A853] text-[#090A0E] p-5 rounded-[2px]">
                    <div className="font-mono-tabular text-xs font-extrabold uppercase">
                      Peak Month
                    </div>
                    <div className="text-3xl font-black mt-2">May 2026</div>
                    <div className="text-xs font-semibold mt-1">35 sessions · 208 steps</div>
                  </div>
                  <div className="bg-[#4285F4] text-white p-5 rounded-[2px]">
                    <div className="font-mono-tabular text-xs font-extrabold uppercase">
                      Peak Weekday
                    </div>
                    <div className="text-3xl font-black mt-2">Monday</div>
                    <div className="text-xs font-semibold mt-1 opacity-90">157 recorded steps</div>
                  </div>
                </div>

                {/* Mini Interactive Square Heatmap */}
                <div className="border border-[#272B38] bg-[#11131A] p-5 rounded-[2px] space-y-3">
                  <div className="flex justify-between text-xs font-mono-tabular text-[#A1A9BD]">
                    <span>DAILY ACTIVITY HEATMAP (52-WEEK GRID)</span>
                    <span className="text-[#34A853]">2026-01-05 → 2026-12-05</span>
                  </div>
                  <div className="grid grid-cols-[repeat(26,minmax(0,1fr))] gap-1">
                    {Array.from({ length: 130 }, (_, i) => {
                      const intensity = (i * 17 + (i % 7) * 11) % 10;
                      const bg =
                        intensity >= 8
                          ? "#34A853"
                          : intensity >= 6
                            ? "#4285F4"
                            : intensity >= 4
                              ? "#FBBC04"
                              : "#171A24";
                      return (
                        <div
                          key={i}
                          className="aspect-square border border-[#272B38]/60"
                          style={{ backgroundColor: bg }}
                        />
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {previewTab === "models" && (
              <div className="space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <h3 className="text-2xl font-black">Your model mix</h3>
                    <p className="text-xs text-[#A1A9BD] mt-1">
                      Request counts and token counts are never mixed into one denominator.
                    </p>
                  </div>
                  <div className="inline-flex border border-[#272B38] bg-[#11131A] p-1">
                    <button
                      type="button"
                      onClick={() => setModelDenominator("requests")}
                      className={`px-3 py-1.5 text-xs font-bold uppercase cursor-pointer ${modelDenominator === "requests"
                        ? "bg-[#FBBC04] text-[#090A0E]"
                        : "text-[#A1A9BD]"
                        }`}
                    >
                      By Requests
                    </button>
                    <button
                      type="button"
                      onClick={() => setModelDenominator("tokens")}
                      className={`px-3 py-1.5 text-xs font-bold uppercase cursor-pointer ${modelDenominator === "tokens"
                        ? "bg-[#FBBC04] text-[#090A0E]"
                        : "text-[#A1A9BD]"
                        }`}
                    >
                      By Tokens
                    </button>
                  </div>
                </div>

                <div className="space-y-3">
                  {(modelDenominator === "requests"
                    ? [
                      { name: "Gemini 3.5 Pro", share: 54.2, color: "#4285F4" },
                      { name: "Gemini 4 Hydrogen (XHigh)", share: 27.1, color: "#34A853" },
                      { name: "Gemini 3.5 Flash", share: 13.5, color: "#FBBC04" },
                      { name: "Gemini 3.0 Thinking", share: 5.2, color: "#EA4335" }
                    ]
                    : [
                      { name: "Gemini 4 Hydrogen (XHigh)", share: 48.6, color: "#4285F4" },
                      { name: "Gemini 3.5 Pro", share: 39.1, color: "#34A853" },
                      { name: "Gemini 3.5 Flash", share: 8.4, color: "#FBBC04" },
                      { name: "Gemini 3.0 Thinking", share: 3.9, color: "#EA4335" }
                    ]
                  ).map((row) => (
                    <div key={row.name} className="space-y-1.5">
                      <div className="flex justify-between text-xs font-mono-tabular">
                        <span className="font-bold text-[#F7F8FB]">{row.name}</span>
                        <span>{row.share}%</span>
                      </div>
                      <div className="h-3 bg-[#171A24] border border-[#272B38]">
                        <div
                          className="h-full transition-all duration-300"
                          style={{ width: `${row.share}%`, backgroundColor: row.color }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {previewTab === "archetype" && (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <span className="font-mono-tabular text-xs text-[#A1A9BD] uppercase">
                    Transparent Signal-Derived Archetype
                  </span>
                  <button
                    type="button"
                    onClick={() => setArchetypeIdx((i) => (i + 1) % ARCHETYPES.length)}
                    className="inline-flex items-center gap-1.5 rounded-[2px] bg-[#FBBC04] hover:bg-[#FDD663] px-3 py-1.5 text-xs font-black uppercase text-[#090A0E] transition cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" /> Cycle Sample Archetype
                  </button>
                </div>

                <div
                  className={`p-6 sm:p-8 rounded-[2px] space-y-2 transition-colors ${activeArchetype.darkText ? "text-[#090A0E]" : "text-white"
                    }`}
                  style={{ backgroundColor: activeArchetype.color }}
                >
                  <div className="inline-flex items-center gap-1.5 bg-[#090A0E] text-white px-2.5 py-1 text-[10px] font-bold font-mono-tabular uppercase">
                    <Sparkles className="w-3 h-3" /> Developer Archetype
                  </div>
                  <div className="text-3xl sm:text-4xl font-black">
                    {activeArchetype.title}
                  </div>
                  <div className="text-sm font-bold opacity-95">
                    {activeArchetype.subtitle}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {activeArchetype.signals.map((sig) => (
                    <div
                      key={sig.label}
                      className="border border-[#272B38] border-l-4 bg-[#11131A] p-4 rounded-[2px]"
                      style={{ borderLeftColor: activeArchetype.color }}
                    >
                      <div className="text-xs text-[#A1A9BD]">{sig.label}</div>
                      <div className="text-2xl font-black font-mono-tabular mt-1">
                        {sig.value}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* PowerShell Step-by-Step Guide (Google 4-Color Cards) */}
      <section id="powershell" className="border-y border-[#DADCE0] bg-[#F8F9FA] py-16">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 space-y-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.16em] text-[#202124]">
                <span className="w-2.5 h-2.5 bg-[#34A853]" />
                30-Second Local Setup
              </div>
              <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-[#202124]">
                Run it right now in PowerShell
              </h2>
              <p className="text-sm sm:text-base text-[#5F6368]">
                Requires Node.js 22.5+ and pnpm 9+. Pick your terminal below and paste step by step.
              </p>
            </div>

            <div className="inline-flex rounded-[4px] border border-[#DADCE0] bg-white p-1">
              {(
                [
                  { id: "powershell", label: "Windows PowerShell" },
                  { id: "unix", label: "macOS / Linux" },
                  { id: "demo", label: "Instant Demo" }
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setShellTab(tab.id)}
                  className={`rounded-[4px] px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${shellTab === tab.id
                    ? "bg-[#1A73E8] text-white"
                    : "text-[#5F6368] hover:text-[#202124]"
                    }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {/* Step 1 — Google Blue */}
            <div className="rounded-[6px] border border-[#DADCE0] border-t-4 border-t-[#4285F4] bg-white overflow-hidden flex flex-col justify-between">
              <div className="bg-[#E8F0FE] px-6 py-4 flex items-center gap-2.5 border-b border-[#D2E3FC]">
                <span className="w-7 h-7 rounded-[4px] bg-[#4285F4] text-white font-mono-tabular text-xs font-bold flex items-center justify-center">
                  01
                </span>
                <h3 className="font-bold text-[#174EA6]">Clone &amp; Build</h3>
              </div>
              <div className="p-6 space-y-4 flex-1 flex flex-col justify-between">
                <p className="text-xs text-[#5F6368] leading-relaxed">
                  {shellTab === "powershell"
                    ? "Moves safely to your $HOME folder first (even if PowerShell opened in C:\\Windows\\System32), clones once, and builds."
                    : "Moves to your home folder (~), clones once if needed, and builds all workspace packages."}
                </p>
                <div className="rounded-[4px] bg-[#202124] p-3 font-mono-tabular text-[11px] text-[#8AB4F8] overflow-x-auto">
                  {step1Cmd}
                </div>
                <div>
                  <CopyButton text={step1Cmd} label="Copy Step 1" />
                </div>
              </div>
            </div>

            {/* Step 2 — Google Green */}
            <div className="rounded-[6px] border border-[#DADCE0] border-t-4 border-t-[#34A853] bg-white overflow-hidden flex flex-col justify-between">
              <div className="bg-[#E6F4EA] px-6 py-4 flex items-center gap-2.5 border-b border-[#CEEAD6]">
                <span className="w-7 h-7 rounded-[4px] bg-[#34A853] text-white font-mono-tabular text-xs font-bold flex items-center justify-center">
                  02
                </span>
                <h3 className="font-bold text-[#137333]">
                  {shellTab === "demo" ? "Run Synthetic Demo" : "Launch Local Wrapped"}
                </h3>
              </div>
              <div className="p-6 space-y-4 flex-1 flex flex-col justify-between">
                <p className="text-xs text-[#5F6368] leading-relaxed">
                  {shellTab === "demo"
                    ? "Try the full 10-card story and LinkedIn PNG/PDF studio immediately with synthetic data."
                    : "Scans ~/.gemini/antigravity* read-only, computes metrics, and opens 127.0.0.1:4317."}
                </p>
                <div className="rounded-[4px] bg-[#202124] p-3 font-mono-tabular text-[11px] text-[#81C995] overflow-x-auto">
                  {step2Cmd}
                </div>
                <div>
                  <CopyButton text={step2Cmd} label="Copy Step 2" />
                </div>
              </div>
            </div>

            {/* Step 3 — Google Yellow */}
            <div className="rounded-[6px] border border-[#DADCE0] border-t-4 border-t-[#FBBC04] bg-white overflow-hidden flex flex-col justify-between">
              <div className="bg-[#FEF7E0] px-6 py-4 flex items-center gap-2.5 border-b border-[#FDE293]">
                <span className="w-7 h-7 rounded-[4px] bg-[#FBBC04] text-[#202124] font-mono-tabular text-xs font-bold flex items-center justify-center">
                  03
                </span>
                <h3 className="font-bold text-[#B06000]">Diagnostics &amp; Share</h3>
              </div>
              <div className="p-6 space-y-4 flex-1 flex flex-col justify-between">
                <p className="text-xs text-[#5F6368] leading-relaxed">
                  Check detected stores anytime with <code className="text-[#202124]">doctor</code> or{" "}
                  <code className="text-[#202124]">scan</code>, then export <span className="font-mono-tabular">1080×1350</span> LinkedIn cards from Card 10.
                </p>
                <div className="rounded-[4px] bg-[#202124] p-3 font-mono-tabular text-[11px] text-[#FDD663] overflow-x-auto">
                  {step3Cmd}
                </div>
                <div>
                  <CopyButton text={step3Cmd} label="Copy Doctor" />
                </div>
              </div>
            </div>
          </div>

          {/* Step 4 Callout — Google Red */}
          <div className="rounded-[6px] border border-[#F6AEA9] bg-[#FCE8E6] px-5 py-4 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <span className="rounded-[4px] bg-[#EA4335] px-2.5 py-1 font-mono-tabular text-[11px] font-bold uppercase text-white">
                PRO TIP
              </span>
              <p className="text-xs sm:text-sm text-[#A50E0E] font-medium">
                Want to test before scanning your own files or scope a custom window? Pass{" "}
                <code className="font-mono-tabular font-bold bg-white/80 px-1.5 py-0.5 rounded-[2px]">
                  --demo
                </code>{" "}
                or{" "}
                <code className="font-mono-tabular font-bold bg-white/80 px-1.5 py-0.5 rounded-[2px]">
                  --from 2026-09-01 --to 2026-12-06
                </code>
                .
              </p>
            </div>
            <CopyButton text="node apps/cli/dist/index.js --demo" label="Copy Demo Flag" />
          </div>
        </div>
      </section>

      {/* Google 4-Color Trust Pillars */}
      <section id="privacy" className="mx-auto max-w-6xl px-4 sm:px-6 py-16 space-y-8">
        <div className="space-y-2 max-w-2xl">
          <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.16em] text-[#202124]">
            <span className="w-2.5 h-2.5 bg-[#EA4335]" />
            Trust &amp; Architecture
          </div>
          <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-[#202124]">
            Engineered so your data stays yours
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {[
            {
              icon: Lock,
              color: "#4285F4",
              iconText: "#FFFFFF",
              title: "Loopback & Token Hardened",
              body: "Binds exclusively to 127.0.0.1 with a random per-run 256-bit session token, strict Origin checks, and zero remote scripts."
            },
            {
              icon: Eye,
              color: "#34A853",
              iconText: "#FFFFFF",
              title: "Strictly Read-Only",
              body: "Streams transcript.jsonl files read-only and inspects SQLite with { readOnly: true }. Never edits or locks active sessions."
            },
            {
              icon: ShieldCheck,
              color: "#FBBC04",
              iconText: "#202124",
              title: "Honest Coverage & Provenance",
              body: "Separates measured metrics from estimates and surfaces exact date spans when older logs lack model or token telemetry."
            },
            {
              icon: Zap,
              color: "#EA4335",
              iconText: "#FFFFFF",
              title: "Offline LinkedIn Studio",
              body: "Renders 1080×1350 Portrait, 1080×1080 Square, 1920×1080 PNGs and multi-page PDFs inside your browser with optional masking."
            }
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="rounded-[6px] border border-[#DADCE0] border-t-4 bg-white p-6 space-y-3"
                style={{ borderTopColor: item.color }}
              >
                <div
                  className="w-10 h-10 rounded-[4px] flex items-center justify-center"
                  style={{ backgroundColor: item.color, color: item.iconText }}
                >
                  <Icon className="w-5 h-5" />
                </div>
                <h3 className="font-semibold text-[#202124]">{item.title}</h3>
                <p className="text-xs text-[#5F6368] leading-relaxed">{item.body}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="border-t border-[#DADCE0] bg-[#F8F9FA] py-16">
        <div className="mx-auto max-w-3xl px-4 sm:px-6 space-y-6">
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#202124] text-center">
            Frequently Asked Questions
          </h2>

          <div className="space-y-3">
            {FAQS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div
                  key={item.q}
                  className="rounded-[6px] border border-[#DADCE0] bg-white overflow-hidden transition-colors"
                  style={isOpen ? { borderLeftWidth: "4px", borderLeftColor: item.color } : undefined}
                >
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="w-full px-5 py-4 text-left flex items-center justify-between gap-4 font-semibold text-sm text-[#202124] hover:bg-[#F8F9FA] cursor-pointer"
                  >
                    <span>{item.q}</span>
                    <ChevronDown
                      className={`w-4 h-4 text-[#5F6368] shrink-0 transition-transform ${isOpen ? "rotate-180" : ""
                        }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="px-5 pb-4 text-xs sm:text-sm text-[#5F6368] leading-relaxed border-t border-[#F1F3F4] pt-3">
                      {item.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-[#DADCE0] bg-white py-8">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 flex flex-wrap items-center justify-between gap-4 text-xs text-[#5F6368]">
          <div className="flex items-center gap-2">
            <span className="inline-flex gap-0.5">
              <span className="w-2 h-2 bg-[#4285F4]" />
              <span className="w-2 h-2 bg-[#EA4335]" />
              <span className="w-2 h-2 bg-[#FBBC04]" />
              <span className="w-2 h-2 bg-[#34A853]" />
            </span>
            <span>
              <strong className="text-[#202124]">Antigravity Wrapped</strong> · Open-Source MIT
              License · Local-First Developer Analytics
            </span>
          </div>
          <div>
            Unofficial community-built project — not affiliated with or endorsed by Google.
          </div>
        </div>
      </footer>

      {/* Bottom 4-Color Google Bar */}
      <div className="grid grid-cols-4 h-1.5 w-full">
        <div className="bg-[#4285F4]" />
        <div className="bg-[#EA4335]" />
        <div className="bg-[#FBBC04]" />
        <div className="bg-[#34A853]" />
      </div>
    </div>
  );
}
