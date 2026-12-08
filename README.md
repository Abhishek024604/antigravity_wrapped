<p>
  <img src="assets/logo.png" alt="Antigravity Wrapped logo" width="84" />
</p>

# Antigravity Wrapped

**Your year. Your agents. Your Antigravity.**

An open-source, local-first developer analytics and shareable year-in-review experience for Google Antigravity users. Run one CLI command, inspect your local agent activity read-only, explore a 10-card interactive story in your browser, and export privacy-safe share cards.

> **Disclaimer:** Antigravity Wrapped is an unofficial, community-built open-source project and is not affiliated with, endorsed by, or officially supported by Google.

---

## Core Promises

- **100% Local-First & Offline:** Raw conversations and analytics stay on your machine. No cloud backend, no telemetry, no remote fonts/scripts, and no remote AI calls.
- **Strictly Read-Only Extraction:** Source databases and transcript logs are never modified, compacted, locked, or deleted.
- **Evidence-Based & Provenance-Tagged:** Every metric tracks whether it is `measured`, `derived`, `estimated`, or `unavailable`. Unavailable token or timing fields are reported honestly rather than faked as zero.
- **Privacy-Safe Exports by Default:** Project/workspace names and session titles are redacted by default in exports, and raw prompt text is never stored in generated reports.

---

## Quick Start

### Prerequisites

- **Node.js** `>= 22.5.0` (tested on Node `v24.22.0` with built-in `node:sqlite`)
- **pnpm** `>= 9.0.0` (when running from source)

### Instant CLI (`npx`, No Clone Needed)

Run from any terminal (Windows PowerShell, macOS, or Linux) with Node.js `>= 22.5.0`:

```bash
# Generate and open your local Wrapped experience
npx -y antigravity-wrapped

# Preview immediately using the built-in synthetic 2026 demo dataset
npx -y antigravity-wrapped --demo

# Diagnose local Antigravity installations and format support
npx -y antigravity-wrapped doctor

# Scan stores and print date coverage without starting a server
npx -y antigravity-wrapped scan
```

Or install globally (`npm install -g antigravity-wrapped`) and run `antigravity-wrapped` / `agy-wrapped`.

### Run from Source (Windows PowerShell)

> Note: If PowerShell opened in `C:\Windows\System32`, move into `$HOME` first so `git clone` doesn't fail with `Permission denied`.

```powershell
Set-Location $HOME
if (!(Test-Path antigravity_wrapped\.git)) { git clone https://github.com/Abhishek024604/antigravity_wrapped.git }
if (Test-Path antigravity_wrapped\package.json) {
  Set-Location antigravity_wrapped
  pnpm install
  if ($? -and ($LASTEXITCODE -eq 0)) { pnpm build }
  if ($? -and ($LASTEXITCODE -eq 0)) { node apps/cli/dist/index.js }
}
```

### Run from Source (macOS / Linux)

```bash
cd ~ && git clone https://github.com/Abhishek024604/antigravity_wrapped.git
cd ~/antigravity_wrapped
pnpm install
pnpm build

# Preview immediately using the built-in synthetic 2026 demo dataset
node apps/cli/dist/index.js --demo

# Diagnose local Antigravity installations and format support
node apps/cli/dist/index.js doctor

# Scan stores and print date coverage without starting a server
node apps/cli/dist/index.js scan

# Generate and open your local Wrapped experience
node apps/cli/dist/index.js
```

When installed globally (`npm install -g antigravity-wrapped`):

```bash
agy-wrapped
```

---

## CLI Reference

| Command | Purpose |
| --- | --- |
| `agy-wrapped` | Discover local stores, compute analytics, start loopback server, and open browser |
| `agy-wrapped --demo` | Launch the interactive Wrapped experience using synthetic 2026 data |
| `agy-wrapped --year 2026` | Generate Wrapped for a specific calendar year |
| `agy-wrapped --from 2026-01-01 --to 2026-12-31` | Filter to a custom date range (`YYYY-MM-DD`) |
| `agy-wrapped --tz America/Los_Angeles` | Override display timezone (defaults to system timezone) |
| `agy-wrapped --output ./wrapped` | Export sanitized `wrapped-report.json` to a directory |
| `agy-wrapped --json` | Print sanitized report JSON to stdout and exit |
| `agy-wrapped --no-open` | Start local server without launching a browser |
| `agy-wrapped --port 4317` | Request a specific `127.0.0.1` port |
| `agy-wrapped --data-dir <path...>` | Add custom Antigravity data directories |
| `agy-wrapped --only-data-dir` | Restrict scanning strictly to `--data-dir` paths |
| `agy-wrapped --exclude-workspace <id...>` | Exclude specific workspace IDs before analysis |
| `agy-wrapped --clear-cache` | Delete temporary local cache directory |
| `agy-wrapped doctor` | Diagnose candidate paths, permissions, and format fingerprints |
| `agy-wrapped scan` | Inspect supported stores and available date coverage |

---

## Architecture

```text
                 agy-wrapped CLI
                        |
             1. Platform + data discovery
                        |
             2. Versioned source adapters (read-only)
                        |
                Normalized dataset
                        |
                 Analytics engine
                        |
          Local HTTP server (127.0.0.1 only,
          per-run token + restrictive CORS)
                        |
                 React Wrapped UI
                        |
         Preview / PNG & PDF Export / JSON
```

### Repository Layout

- `packages/shared` — Shared TypeScript report contracts, formatting, and privacy redaction utilities
- `packages/core` — Discovery, read-only adapters, deduplication, normalization, and pure analytics modules
- `apps/cli` — `agy-wrapped` CLI (`commander`) and loopback-only Hono server
- `apps/web` — 10-card React + Tailwind Wrapped story UI, SVG charts, canvas PNG renderer, and offline PDF generator
- `fixtures/` — Synthetic directory layouts and schema compatibility edge-case fixtures
- `tests/` — Unit, integration, and Playwright end-to-end tests
- `docs/` — [Data Formats](docs/DATA_FORMATS.md), [Privacy](docs/PRIVACY.md), and [Contributing](docs/CONTRIBUTING.md)

---

## Compatibility Matrix

| Surface / Format | Windows 10/11 | macOS | Linux | Notes |
| --- | --- | --- | --- | --- |
| `~/.gemini/antigravity/brain/*/transcript.jsonl` | Verified | Layout supported (untested on CI macOS) | Layout supported (untested on CI Linux) | Primary verified format (`transcript.jsonl`, `chunks/transcript/*.jsonl`, `transcript_full.jsonl`) |
| `~/.gemini/antigravity-ide/brain/*/transcript.jsonl` | Verified | Layout supported (untested on CI macOS) | Layout supported (untested on CI Linux) | Deduplicated automatically with Hub transcripts by session UUID |
| `~/.gemini/antigravity-cli/` | Layout supported (unverified with live CLI store) | Layout supported (unverified) | Layout supported (unverified) | Reported cleanly by `doctor` and `scan` |
| SQLite (`conversation_summaries.db`, `conversations/*.db`) | Read-only schema fingerprint | Read-only schema fingerprint | Read-only schema fingerprint | Inspected via `node:sqlite` `{ readOnly: true }`; binary/unverified payloads skipped honestly |
| Protobuf (`*.pb`, `agyhub_summaries_proto.pb`) | Detected & reported | Detected & reported | Detected & reported | Reported as `detected-unsupported` until compiled `.proto` schemas are verified |

---

## Development & Testing

```bash
# Typecheck and build all packages
pnpm build

# Run unit and integration tests (Vitest)
pnpm test

# Run end-to-end browser tests (Playwright)
pnpm test:e2e
```
