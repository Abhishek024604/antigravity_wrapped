# Antigravity Data Formats & Adapters

Antigravity Wrapped isolates local storage parsing behind versioned adapters in `packages/core/src/adapters/` so changes to Antigravity's storage layout do not affect the analytics engine or UI.

## Candidate Discovery Roots

Discovery checks the following locations (in addition to `AGY_WRAPPED_DATA_DIR`, `ANTIGRAVITY_HOME`, `ANTIGRAVITY_DATA_DIRS`, and `--data-dir`):

| Source | Windows | macOS | Linux |
| --- | --- | --- | --- |
| Antigravity Desktop / Hub | `%USERPROFILE%\.gemini\antigravity` | `~/.gemini/antigravity` | `~/.gemini/antigravity` |
| Antigravity IDE | `%USERPROFILE%\.gemini\antigravity-ide` | `~/.gemini/antigravity-ide` | `~/.gemini/antigravity-ide` |
| Antigravity CLI | `%USERPROFILE%\.gemini\antigravity-cli` | `~/.gemini/antigravity-cli` | `~/.gemini/antigravity-cli` |
| Desktop App Profile | `%APPDATA%\Antigravity` | `~/Library/Application Support/Antigravity` | `~/.config/Antigravity` |
| IDE App Profile | `%APPDATA%\Antigravity IDE` | `~/Library/Application Support/Antigravity IDE` | `~/.config/Antigravity IDE` |

## Verified Format: `antigravity-transcript-jsonl`

Reads session directories inside `<root>/brain/<session-uuid>/`:

1. `.system_generated/logs/transcript.jsonl` (preferred)
2. `.system_generated/logs/chunks/transcript/*.jsonl` (fallback)
3. `.system_generated/logs/transcript_full.jsonl` (fallback)

### Observed JSONL Fields

Each line represents a step in the conversation:

- `step_index` (`number`) — sequential step index
- `source` (`string`) — e.g. `"USER_EXPLICIT"`, `"MODEL"`
- `type` (`string`) — e.g. `"USER_INPUT"`, `"PLANNER_RESPONSE"`, `"GENERIC"`
- `status` (`string`) — e.g. `"DONE"`
- `created_at` (`string`) — RFC 3339 timestamp (normalized internally to UTC ISO-8601)
- `model` (`string`, optional) — model identifier on `PLANNER_RESPONSE` turns
- `input_tokens`, `cache_read_tokens`, `output_tokens`, `reasoning_tokens` (`number`, optional)
- `tool_calls` (`Array<{ name, args }>`, optional) — used to count tool invocations and infer project folder basenames without retaining raw file paths or prompt content

## Deduplication Rule

Sessions appearing in overlapping stores (for example both `antigravity/brain/<uuid>` and `antigravity-ide/brain/<uuid>`) are deduplicated by `sessionId`:

1. Keep the copy with more recorded events.
2. Break ties by richer metadata (workspace ID, token fields, timestamps).
3. Break remaining ties by source priority: `hub > ide > cli > unknown`.

## Unparsed Binary & Unverified Stores

- **SQLite databases** (`conversation_summaries.db`, `conversations/*.db`): Opened strictly via `node:sqlite` `{ readOnly: true }` to inspect `sqlite_master` table names for `doctor` and `scan`. Unverified table payloads are never guessed.
- **Protobuf blobs** (`conversations/*.pb`, `agyhub_summaries_proto.pb`): Inventoried by file count and reported honestly as `detected-unsupported`.
