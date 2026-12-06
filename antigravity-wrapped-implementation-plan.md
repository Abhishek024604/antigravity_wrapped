# Antigravity Wrapped --- Implementation Plan

> **Working name:** Antigravity Wrapped\
> **Tagline:** Your year. Your agents. Your Antigravity.\
> **Product type:** Open-source, local-first developer analytics and
> year-in-review experience\
> **Primary interface:** Local web app launched through a CLI\
> **Platforms:** Windows, macOS, Linux\
> **License:** MIT (recommended; confirm before publishing)

------------------------------------------------------------------------

## 1. Product vision

Antigravity Wrapped turns a developer's local Antigravity activity into
a personalized, visually rich, shareable year-in-review.

The product should feel like a story, not a monitoring dashboard. A user
runs one CLI command, the tool discovers supported Antigravity data,
computes insights locally, starts a local web server, and opens an
interactive Wrapped experience in the browser.

**Core promise:** Understand and celebrate how you worked with AI agents
this year---without uploading private conversations or source code.

### Product principles

1.  **Local-first and private by default:** raw conversations and
    analytics remain on the user's machine.
2.  **Read-only extraction:** never modify, compact, delete, or lock
    Antigravity's source data.
3.  **Evidence-based insights:** distinguish directly measured metrics
    from estimates and derived classifications.
4.  **Storytelling over dashboards:** reveal insights through a sequence
    of designed cards.
5.  **Share by choice:** users explicitly select and export cards;
    nothing is published automatically.
6.  **Resilient to format changes:** isolate storage parsing behind
    versioned adapters and fixtures.
7.  **Fast first run:** a simple install and one command should be
    enough for a supported installation.

------------------------------------------------------------------------

## 2. Target users and use cases

### Primary users

-   Developers who use Google Antigravity regularly.
-   Developers experimenting with AI-assisted coding and agent
    workflows.
-   Open-source contributors who enjoy sharing developer statistics.
-   Technical creators who want a personalized year-end recap.

### Main use cases

-   Generate a 2026 year-in-review from local Antigravity activity.
-   See usage trends across sessions, days, models and projects.
-   Discover working patterns and recurring topics.
-   Export attractive social cards for LinkedIn, X and other platforms.
-   Compare a current period with an earlier period when enough local
    history exists.

------------------------------------------------------------------------

## 3. Scope and release strategy

### MVP --- launch-worthy first version

The MVP should prove the complete journey from local data discovery to a
shareable Wrapped story.

  -----------------------------------------------------------------------
  Area                                MVP scope
  ----------------------------------- -----------------------------------
  CLI                                 Install/run command, help, version,
                                      platform detection

  Discovery                           Detect common Antigravity data
                                      directories

  Extraction                          Read supported local databases and
                                      transcript formats

  Analytics                           Sessions, activity days, usage over
                                      time, model breakdown where
                                      available

  Story                               8--10 animated Wrapped cards

  Export                              Download individual cards and a
                                      complete recap

  Privacy                             Local-only processing, read-only
                                      source access

  Reliability                         Clear unsupported-format and
                                      missing-data messages
  -----------------------------------------------------------------------

### V1 --- richer insights

-   Project/workspace-level breakdowns.
-   Topic and task-category analysis.
-   Prompt and response statistics where reliably available.
-   Work rhythm and streak insights.
-   More share templates and aspect ratios.
-   Optional comparison between two time periods.
-   Better handling of multiple Antigravity installations and profiles.

### Later / experimental

-   Historical year comparisons.
-   Opt-in community benchmark aggregation using explicitly shared,
    anonymized metrics.
-   Additional AI coding tools as separate adapters.
-   Optional local LLM-assisted topic/personality summaries.
-   User-created card themes and templates.

Do not delay the first release for multi-tool support, cloud accounts,
leaderboards or AI-generated personality analysis.

------------------------------------------------------------------------

## 4. User experience

### Primary command

Recommended user journey:

``` bash
# Install globally (example package name)
npm install -g antigravity-wrapped

# Generate and open the local Wrapped experience
agy-wrapped
```

The exact package name and executable name must be checked for
availability before publishing.

Alternative invocation during development:

``` bash
npx antigravity-wrapped
```

### First-run flow

1.  User runs `agy-wrapped`.
2.  CLI detects the operating system and likely Antigravity data
    locations.
3.  CLI checks whether supported data exists and identifies available
    date coverage.
4.  CLI explains what will be read and confirms the local-only behavior.
5.  Read-only extraction and analytics run.
6.  CLI starts a server bound to `127.0.0.1` on an available port.
7.  Browser opens the Wrapped experience.
8.  User navigates the story and exports selected cards.
9.  User closes the experience; the local server shuts down cleanly.

Example terminal experience:

``` text
  ANTIGRAVITY WRAPPED

  Checking your Antigravity installation...
  ✓ Installation detected
  ✓ Conversation stores found
  ✓ Read-only scan complete
  ✓ Analytics generated

  Your 2026 Wrapped is ready.

  Local URL: http://127.0.0.1:4317

  Press Ctrl+C to exit.
```

The CLI must not claim success until each stage actually completes.

### CLI commands

  -------------------------------------------------------------------------------------
  Command                                           Purpose
  ------------------------------------------------- -----------------------------------
  `agy-wrapped`                                     Generate and open the default
                                                    Wrapped

  `agy-wrapped --year 2026`                         Generate a specific calendar year

  `agy-wrapped --from 2026-01-01 --to 2026-12-31`   Generate a custom date range

  `agy-wrapped --output ./wrapped`                  Write generated report assets to a
                                                    chosen directory

  `agy-wrapped --json`                              Export machine-readable analytics

  `agy-wrapped --no-open`                           Start local server without opening
                                                    a browser

  `agy-wrapped --port 4317`                         Request a preferred port

  `agy-wrapped doctor`                              Diagnose installation and data
                                                    discovery

  `agy-wrapped scan`                                Inspect supported stores and
                                                    available date coverage

  `agy-wrapped --help`                              Show usage
  -------------------------------------------------------------------------------------

Exact command syntax can be refined during implementation. Keep the
default command short.

------------------------------------------------------------------------

## 5. Wrapped experience --- feature specification

The experience should be a sequence of full-screen or near-full-screen
cards with keyboard, mouse and touch navigation. It should also work as
a conventional page for accessibility and reduced-motion preferences.

### Card 1 --- The opening

**Headline:** Your year, powered by agents.

-   Year and product identity.
-   Personalized opening statement.
-   Animated but lightweight background.
-   Start/continue interaction.

### Card 2 --- Your year in numbers

Potential metrics:

-   Total sessions.
-   Total active days.
-   Total recorded turns or steps, if reliably available.
-   Total prompts/messages, if reliably available.
-   Total token counts, only where the source provides trustworthy
    values.

Each metric must show a meaningful label and avoid implying that
unavailable values are zero.

### Card 3 --- Your AI work rhythm

-   Activity heatmap by day.
-   Most active month.
-   Most active weekday.
-   Longest activity streak, with a clearly documented definition.
-   Time-of-day distribution when timestamps and timezone are reliable.

Do not infer the user's working hours from sparse or incomplete records.

### Card 4 --- Your model mix

-   Usage by model.
-   Share of recorded requests or tokens by model, depending on the
    available fields.
-   Most-used model.
-   Model diversity count.

Never combine request counts and token counts into one percentage.
Explain which denominator is used.

### Card 5 --- Your project universe

-   Workspaces/projects with recorded activity.
-   Most active workspace.
-   Distribution of sessions by workspace.
-   Number of distinct workspaces.

Workspace names may contain private information. Let users hide or
rename them before exporting.

### Card 6 --- Your longest session

-   Longest session by elapsed time, if reliable start/end timestamps
    exist.
-   Otherwise show longest session by recorded steps or turns.
-   Session title should be hidden by default or editable before
    sharing.

Clearly label the measurement used. Do not equate elapsed time between
first and last event with continuous active work.

### Card 7 --- What you worked on

Potential task categories:

-   Coding and implementation.
-   Debugging.
-   Research and learning.
-   Refactoring and architecture.
-   Documentation.
-   Testing.
-   Other / unclassified.

Use deterministic, transparent heuristics for the first release. If
local AI classification is introduced later, make it optional, explain
what text is processed, and keep it local where possible.

### Card 8 --- Your developer archetype

Examples of playful labels:

-   The Parallel Builder.
-   The Debugging Detective.
-   The Architecture Thinker.
-   The Midnight Experimenter.
-   The Rapid Prototyper.

This is an entertainment feature, not a psychological assessment. Derive
it from transparent, documented activity signals and avoid presenting
weak inferences as facts.

### Card 9 --- Your standout moment

Potential highlights:

-   Most active day.
-   Highest session count in a day.
-   Biggest month.
-   Most-used workspace.
-   A notable change in activity over the year.

Only generate a highlight if the underlying data supports it.

### Card 10 --- Share your Wrapped

-   Download the complete story as images or PDF.
-   Download individual cards as PNG.
-   Choose a public-safe version with project names and conversation
    text hidden.
-   Add a small project attribution/URL.
-   Provide a concise suggested social caption that users can edit.

The user must preview exports before saving or sharing.

------------------------------------------------------------------------

## 6. Data discovery and extraction

This is the highest-risk technical area. Antigravity's local storage
layout and serialization may change between product generations and
operating systems.

### Discovery strategy

Build a dedicated discovery module. It should:

1.  Resolve the user's home directory.
2.  Check documented and observed Antigravity data roots.
3.  Support environment overrides where appropriate.
4.  Detect multiple installations or profiles.
5.  Identify candidate conversation stores and transcript directories.
6.  Record format/version fingerprints.
7.  Report unsupported or ambiguous stores instead of guessing.

Candidate locations to validate with real installations include:

  -----------------------------------------------------------------------
  Product / store                     Candidate location
  ----------------------------------- -----------------------------------
  Antigravity desktop / hub           `~/.gemini/antigravity/`

  Antigravity IDE                     `~/.gemini/antigravity-ide/`

  Antigravity CLI                     `~/.gemini/antigravity-cli/`

  Windows app profile                 `%APPDATA%` / product-specific
                                      application folders

  macOS app profile                   `~/Library/Application Support/`

  Linux app profile                   `~/.config/`
  -----------------------------------------------------------------------

Conversation data may be stored in SQLite databases, Protobuf payloads,
JSONL transcript logs, or other formats depending on product generation.
Do not hard-code a single format.

### Adapter architecture

Use a stable internal interface:

``` ts
interface AntigravityAdapter {
  id: string;
  detect(): Promise<DetectionResult>;
  inspect(): Promise<StoreInspection>;
  extract(options: ExtractOptions): Promise<NormalizedDataset>;
}
```

Each storage generation gets its own adapter, for example:

``` text
adapters/
  antigravity-hub-sqlite/
  antigravity-ide-sqlite/
  antigravity-cli-sqlite/
  antigravity-transcript-jsonl/
  antigravity-legacy-protobuf/
```

Only implement adapters after collecting representative, legally and
ethically obtained test fixtures and verifying the schema.

### Read-only safety requirements

-   Open SQLite sources in read-only mode.
-   Never execute schema migrations or write queries against source
    databases.
-   Never delete, compact, repair or rename Antigravity files.
-   Do not read unrelated project source files.
-   Do not collect credentials, cookies, tokens, API keys or account
    secrets.
-   Avoid reading full transcript bodies unless a specific feature
    requires them.
-   Prefer metadata and event summaries over raw prompt content.
-   Handle SQLite WAL files safely and test behavior while Antigravity
    is running.
-   Do not lock or interfere with active sessions.
-   Bound memory and processing time for large histories.

### Normalized internal data model

Normalize all supported formats into a versioned model. Example:

``` ts
type NormalizedSession = {
  id: string;
  source: "hub" | "ide" | "cli" | "unknown";
  startedAt?: string;
  endedAt?: string;
  workspaceId?: string;
  title?: string;
  events: NormalizedEvent[];
};

type NormalizedEvent = {
  id: string;
  sessionId: string;
  timestamp?: string;
  role?: "user" | "assistant" | "tool" | "system" | "unknown";
  model?: string;
  eventType?: string;
  promptTokens?: number;
  outputTokens?: number;
  cachedTokens?: number;
  reasoningTokens?: number;
  toolName?: string;
};

type NormalizedDataset = {
  schemaVersion: number;
  generatedAt: string;
  dateRange: { from?: string; to?: string };
  sessions: NormalizedSession[];
  warnings: string[];
};
```

This is an illustrative internal contract. Actual field availability
depends on the source adapter. Preserve provenance and confidence for
every metric.

### Metric provenance

Every metric should carry:

-   Value.
-   Unit.
-   Source fields used.
-   Calculation definition.
-   Coverage period.
-   Confidence/status: `measured`, `derived`, `estimated`, or
    `unavailable`.

Never fabricate token usage, model names, session durations or user
activity.

------------------------------------------------------------------------

## 7. Analytics engine

Keep analytics independent from the UI and storage adapters.

Suggested modules:

``` text
analytics/
  activity.ts
  sessions.ts
  models.ts
  workspaces.ts
  token-usage.ts
  streaks.ts
  task-categories.ts
  highlights.ts
  archetypes.ts
  provenance.ts
```

### Initial metric definitions

  -----------------------------------------------------------------------
  Metric                              Definition
  ----------------------------------- -----------------------------------
  Sessions                            Unique supported
                                      conversation/session IDs in
                                      selected date range

  Active day                          Calendar day with at least one
                                      qualifying recorded event

  Active streak                       Consecutive active calendar days in
                                      selected timezone

  Longest session                     Difference between first and last
                                      reliable event timestamps, or a
                                      separately labelled event-count
                                      metric

  Model share                         Model's recorded request count or
                                      token count divided by the
                                      corresponding total

  Workspace activity                  Sessions or events grouped by
                                      normalized workspace identifier

  Daily activity                      Qualifying events grouped by local
                                      calendar date

  Task category                       Count of classified
                                      sessions/events, with unclassified
                                      share shown
  -----------------------------------------------------------------------

### Timezone handling

-   Preserve source timestamps in UTC internally.
-   Resolve display timezone explicitly.
-   Default to the machine's local timezone.
-   Document day-boundary behavior.
-   Avoid silently shifting historical dates.

### Deduplication

-   Detect duplicate sessions across overlapping stores.
-   Use stable IDs where possible.
-   If IDs collide or copies differ, apply a deterministic documented
    rule and report deduplication.
-   Do not sum duplicate IDE and CLI copies.

### Token metrics

Token values may be missing, partial, cached, or model-specific.
Distinguish:

-   Prompt/input tokens.
-   Output tokens.
-   Cached tokens.
-   Reasoning/thought tokens.
-   Total recorded tokens.

Do not assume these categories are mutually exclusive. Document the
formula used for any total.

------------------------------------------------------------------------

## 8. Technical architecture

### Recommended stack

  -----------------------------------------------------------------------
  Layer                   Recommendation          Reason
  ----------------------- ----------------------- -----------------------
  CLI                     Node.js + TypeScript    Familiar developer
                                                  installation and
                                                  cross-platform
                                                  distribution

  CLI framework           Commander or Citty      Small, well-understood
                                                  command interface

  Local server            Hono or Fastify         Lightweight HTTP server

  Frontend                React + Vite +          Fast local UI
                          TypeScript              development

  Styling                 Tailwind CSS            Consistent design
                                                  system

  Charts                  Recharts or custom SVG  Clear visualizations

  Local data parsing      Node SQLite library or  Choose based on
                          Python worker if needed verified parser
                                                  requirements

  Export                  Browser canvas / SVG    High-quality share
                          rendering               cards

  Testing                 Vitest + Playwright     Unit and end-to-end
                                                  coverage

  Packaging               npm initially;          Low-friction
                          standalone binaries     distribution
                          later                   
  -----------------------------------------------------------------------

**Important:** Do not introduce a database server, cloud backend, user
accounts or remote analytics for the MVP.

### High-level architecture

``` text
                 agy-wrapped CLI
                        |
             1. Platform + data discovery
                        |
             2. Versioned source adapters
                        |
                Read-only extraction
                        |
                Normalized dataset
                        |
                 Analytics engine
                        |
             Local report JSON / memory
                        |
               Local HTTP server
                 127.0.0.1 only
                        |
                 React Wrapped UI
                        |
          Preview / Export / Download
```

### Suggested repository structure

``` text
antigravity-wrapped/
├── apps/
│   ├── cli/
│   │   └── src/
│   │       ├── commands/
│   │       ├── discovery/
│   │       ├── server/
│   │       └── index.ts
│   └── web/
│       └── src/
│           ├── components/
│           ├── stories/
│           ├── charts/
│           ├── themes/
│           └── export/
├── packages/
│   ├── core/
│   │   ├── adapters/
│   │   ├── normalize/
│   │   ├── analytics/
│   │   └── schema/
│   ├── shared/
│   └── design-system/
├── fixtures/
│   ├── synthetic/
│   └── compatibility/
├── tests/
│   ├── unit/
│   ├── integration/
│   └── e2e/
├── docs/
│   ├── DATA_FORMATS.md
│   ├── PRIVACY.md
│   └── CONTRIBUTING.md
├── package.json
├── README.md
└── LICENSE
```

A monorepo is recommended so the CLI, web app and analytics contracts
can evolve together.

------------------------------------------------------------------------

## 9. Local web server and security

The local web app is a convenience layer over local analytics, not a
public web service.

Requirements:

-   Bind exclusively to `127.0.0.1` by default, not `0.0.0.0`.
-   Select an available port safely.
-   Do not expose raw database paths or transcript content through APIs.
-   Serve only the generated report and explicitly allowed static
    assets.
-   Validate all API inputs.
-   Use a per-run random local session token or equivalent request
    protection where appropriate.
-   Apply restrictive CORS and security headers.
-   Do not load remote scripts, fonts or analytics by default.
-   Avoid logging sensitive prompts, workspace paths or user data.
-   Shut down cleanly on Ctrl+C and handle browser-close behavior.
-   Make temporary report storage location and cleanup policy explicit.

Potential local API:

``` text
GET  /api/health
GET  /api/report
GET  /api/report/metrics
GET  /api/report/stories
POST /api/export
```

The export endpoint should accept only known report/card identifiers and
validated export options---not arbitrary filesystem paths.

------------------------------------------------------------------------

## 10. Design and visual direction

The experience should feel like a polished annual recap, not an admin
dashboard.

### Design principles

-   Strong typography and large numerical moments.
-   Bold, intentional layouts.
-   Dark editorial base theme with a restrained accent palette.
-   Distinct visual treatment for each story card.
-   Smooth transitions that do not slow navigation.
-   Clear progress indicator and next/previous controls.
-   Mobile-friendly share-card previews.
-   Reduced-motion support.
-   Readable contrast and keyboard navigation.

### Interaction requirements

-   Intro and start action.
-   Progress indicator.
-   Keyboard arrows and Escape behavior.
-   Touch/swipe navigation.
-   Skip/replay controls.
-   Card-specific micro-animations.
-   Export preview.
-   Privacy toggle to hide sensitive labels.
-   Responsive layouts.

### Export formats

-   1080 × 1350 portrait cards for LinkedIn.
-   1080 × 1080 square cards.
-   1920 × 1080 landscape cards.
-   Complete story as PDF.
-   Optional JSON report for advanced users.

Ensure text remains legible and charts do not depend only on color.

------------------------------------------------------------------------

## 11. Privacy and user trust

Privacy is a core product feature, not a footnote.

### Defaults

-   No account required.
-   No cloud upload.
-   No telemetry in the MVP.
-   No remote AI calls.
-   No raw conversation text in exported cards by default.
-   No automatic social sharing.
-   No collection of credentials or API keys.

### User controls

-   Exclude selected workspaces.
-   Hide project/workspace names.
-   Hide session titles.
-   Exclude selected date ranges.
-   Preview all exported cards.
-   Delete generated local report/cache.
-   Run a diagnostic scan without generating a Wrapped.

### Synthetic test data

Use synthetic fixtures in tests, screenshots and demos. Never commit
real user conversation databases or transcripts to the repository.

------------------------------------------------------------------------

## 12. Testing and quality strategy

### Unit tests

-   Date and timezone calculations.
-   Session deduplication.
-   Token aggregation.
-   Model grouping.
-   Workspace grouping.
-   Streak calculations.
-   Metric provenance and unavailable states.
-   Task classification rules.

### Adapter tests

For every supported storage format:

-   Valid fixture parses correctly.
-   Missing optional fields are handled.
-   Unknown fields do not crash parsing.
-   Corrupt/truncated data produces a useful warning.
-   Active database reads do not modify source data.
-   Parser output matches expected normalized fixtures.

### Integration tests

-   Discovery on each supported OS path layout.
-   Multiple installations.
-   Mixed storage generations.
-   Large histories.
-   Empty or partial history.
-   Server startup and shutdown.
-   Port conflict handling.
-   Export generation.

### End-to-end tests

-   Install/run flow.
-   First-run detection.
-   Story navigation.
-   Keyboard and touch navigation.
-   Privacy controls.
-   PNG/PDF export.
-   Reduced-motion behavior.

### Compatibility matrix

Test on:

-   Windows 10/11.
-   macOS on Apple Silicon and Intel where available.
-   Linux on at least one mainstream distribution.

Test against multiple Antigravity versions and storage generations. Keep
a compatibility table in the README and clearly mark unverified
combinations.

------------------------------------------------------------------------

## 13. Implementation milestones

### Milestone 0 --- Technical validation

**Goal:** Prove that the data can be extracted safely and consistently.

Tasks: - Collect synthetic or explicitly volunteered, redacted fixtures
from supported Antigravity versions. - Inspect actual directory
structures and schema variants. - Verify candidate data locations on
Windows, macOS and Linux. - Confirm which metrics are truly available. -
Build a read-only proof-of-concept parser. - Document unknowns and
unsupported formats.

**Exit criteria:** A test command can detect at least one supported
installation and extract a normalized set of sessions without modifying
source files.

### Milestone 1 --- Core engine

Tasks: - Define normalized schemas. - Implement discovery. - Implement
the first verified adapter. - Add deduplication. - Implement basic
analytics. - Add parser fixtures and tests. - Add `doctor` and `scan`
commands.

**Exit criteria:** Deterministic JSON report generated from fixtures and
a real supported installation.

### Milestone 2 --- CLI and local server

Tasks: - Build CLI command structure. - Add date range and output
options. - Start server on loopback. - Implement report API. - Add
graceful shutdown and port handling. - Add clear terminal feedback.

**Exit criteria:** One command launches a local browser experience from
generated report data.

### Milestone 3 --- Wrapped frontend

Tasks: - Build design system. - Implement story navigation. - Create
8--10 story cards. - Add charts and animations. - Add responsive
behavior. - Add accessibility and reduced-motion support.

**Exit criteria:** A complete, coherent story can be navigated using
synthetic data.

### Milestone 4 --- Export and privacy

Tasks: - Add PNG export. - Add PDF export. - Add sensitive-label
hiding. - Add workspace/date exclusions. - Add preview and
confirmation. - Audit server binding and local API exposure.

**Exit criteria:** A user can create and inspect safe shareable cards
without sending data anywhere.

### Milestone 5 --- Beta and public launch

Tasks: - Test on all supported operating systems. - Publish package and
GitHub releases. - Create demo GIF/video using synthetic data. - Write
installation and troubleshooting docs. - Add issue templates and
contribution guidelines. - Publish a short product demo and launch post.

**Exit criteria:** Clean installation, reliable generation, documented
compatibility, privacy explanation and reproducible demo.

------------------------------------------------------------------------

## 14. Prioritized backlog

### P0 --- Required for launch

-   [ ] Validate Antigravity data locations and formats.
-   [ ] Read-only local discovery.
-   [ ] One verified storage adapter.
-   [ ] Normalized data schema.
-   [ ] Sessions and activity analytics.
-   [ ] CLI command to generate and open local app.
-   [ ] Loopback-only local server.
-   [ ] Core Wrapped story cards.
-   [ ] PNG export.
-   [ ] Privacy-safe defaults.
-   [ ] Synthetic test fixtures.
-   [ ] README and installation instructions.

### P1 --- Important improvements

-   [ ] Additional verified storage adapters.
-   [ ] Model usage breakdown.
-   [ ] Token usage breakdown where available.
-   [ ] Workspace insights.
-   [ ] Time-of-day and streak insights.
-   [ ] PDF export.
-   [ ] User-configurable date range.
-   [ ] Sensitive workspace/session hiding.
-   [ ] Cross-platform automated tests.

### P2 --- Later

-   [ ] Optional local topic classification.
-   [ ] Additional visual themes.
-   [ ] Year-over-year comparisons.
-   [ ] Custom card templates.
-   [ ] Other AI coding tool adapters.
-   [ ] Opt-in anonymized community benchmarks.

------------------------------------------------------------------------

## 15. Risks and mitigations

  -----------------------------------------------------------------------
  Risk                                Mitigation
  ----------------------------------- -----------------------------------
  Antigravity storage format changes  Versioned adapters, fixtures,
                                      compatibility checks

  Data differs by product generation  Discovery and explicit source
                                      identification

  Token fields are incomplete         Provenance and unavailable states

  Duplicate IDE/CLI records           Stable-ID deduplication and source
                                      precedence

  Private project details leak into   Redaction defaults and export
  exports                             preview

  Large databases make first run slow Incremental parsing, bounded
                                      memory, caching

  Active sessions change during       Read-only access, WAL-aware tests,
  scanning                            retry/warning behavior

  Users expect official Google        Clear unofficial community-project
  affiliation                         disclaimer

  Metrics are misinterpreted          Show definitions, units, coverage
                                      and confidence
  -----------------------------------------------------------------------

------------------------------------------------------------------------

## 16. Launch positioning

### One-line description

An open-source, local-first Wrapped experience for Google Antigravity
users. See your AI-assisted development year through beautiful,
personalized stories and shareable stats.

### GitHub repository description

`Your year with Antigravity, wrapped. Local-first developer analytics and a shareable year-in-review, launched with one CLI command.`

### Launch message

> Spotify has Wrapped. GitHub has contribution graphs. Now your year
> with AI agents deserves a recap too.
>
> Introducing Antigravity Wrapped: a local-first, open-source experience
> that turns your Antigravity activity into a personalized
> year-in-review.
>
> Run one command, explore your stats, and share your developer story.
>
> Your data stays on your machine.

### Launch assets

-   Short demo video showing CLI → browser → story → export.
-   4--6 sample cards generated from synthetic data.
-   README hero image.
-   Architecture diagram.
-   Privacy and data-format documentation.
-   Compatibility table.
-   Clear disclaimer: unofficial, community-built, not affiliated with
    or endorsed by Google.

------------------------------------------------------------------------

## 17. Definition of done

The MVP is ready when:

1.  A new user can install and launch it with a documented CLI command.
2.  The tool detects a verified Antigravity installation.
3.  Source data is accessed read-only.
4.  Unsupported formats are reported honestly.
5.  Metrics are traceable to source data and documented calculations.
6.  The Wrapped story works without a network connection after
    installation.
7.  Users can export attractive cards.
8.  Sensitive project details are hidden by default.
9.  The app runs on supported Windows, macOS and Linux environments.
10. The repository includes tests, documentation, license and a
    synthetic demo dataset.

------------------------------------------------------------------------

## 18. Immediate next steps

Do these in order:

1.  **Validate the data contract first.** Do not start with frontend
    polish. Inspect real Antigravity installations and confirm exactly
    which records and fields are available.
2.  Build a small read-only scanner that reports detected stores, format
    fingerprints, session counts and date coverage.
3.  Create synthetic normalized data and lock the analytics contract.
4.  Build the CLI-to-local-web-app skeleton.
5.  Implement the first complete Wrapped story using synthetic data.
6.  Connect the verified adapter and validate every displayed metric.
7.  Polish exports, privacy controls and cross-platform packaging.

**The most important engineering decision:** keep data extraction,
analytics and presentation separate. Antigravity's storage can change;
the Wrapped experience and normalized analytics contract should not need
to be rewritten every time it does.
