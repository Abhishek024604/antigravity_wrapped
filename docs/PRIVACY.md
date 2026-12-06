# Privacy & Security Architecture

Privacy is a first-class design guarantee in Antigravity Wrapped.

## 1. Local-Only Execution

- No accounts, cloud APIs, telemetry, or crash uploads.
- The local web app bundles all scripts and styles locally and loads **zero** external scripts, stylesheets, or remote fonts (`Content-Security-Policy: default-src 'self'`).
- All PNG and PDF share cards are rendered directly in your browser using HTML5 Canvas and an offline pure-TypeScript PDF 1.4 writer.

## 2. Read-Only Source Access

- Transcript JSONL files are streamed read-only.
- SQLite inspection uses `{ readOnly: true }` and never runs migrations, checkpoints, or write queries.
- Credential files, cookies, tokens, `mcp_config.json`, and unrelated workspace source files are never collected or read.

## 3. Data Minimization & Redaction

- Raw prompt `content` and `thinking` text are **never stored** in `NormalizedDataset`, `WrappedReport`, or HTTP responses.
- Task-category classification computes deterministic counters in memory during line parsing and immediately discards the text line.
- Workspace labels store only the project folder basename alongside a SHA-256 hash ID (`ws_<12hex>`), and are masked as `Project A`, `Project B`, ... by default in public exports.
- Session titles are hidden by default.

## 4. Loopback Server Hardening

- Bound exclusively to `127.0.0.1` (never `0.0.0.0`).
- Protected by a per-run 256-bit random session token (`X-Agy-Wrapped-Token`) verified in constant time.
- Rejects cross-origin browser requests (`Origin` outside `127.0.0.1:<port>` / `localhost:<port>` returns `403`).
- `POST /api/export` validates strict Zod enums and never accepts arbitrary filesystem paths.
