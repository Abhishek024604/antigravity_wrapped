import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import readline from "node:readline";
import type {
  AntigravitySource,
  NormalizedDataset,
  NormalizedEvent,
  NormalizedSession,
  SessionSignals,
  StoreInspection
} from "@agy-wrapped/shared";
import type { DiscoveredLocation } from "../discovery/index.js";
import { TranscriptLineSchema } from "../schema/index.js";
import type { AntigravityAdapter, DetectionResult, ExtractOptions } from "./types.js";
import {
  classifyPromptSignals,
  extractPathsFromTranscriptLine,
  extractWorkspaceFromPath
} from "./workspace-extract.js";

const DEFAULT_MAX_FILE_BYTES = 25 * 1024 * 1024; // 25 MiB per transcript safeguard

export class AntigravityTranscriptJsonlAdapter implements AntigravityAdapter {
  public readonly id = "antigravity-transcript-jsonl";

  constructor(private readonly locations: DiscoveredLocation[]) {}

  private getBrainLocations(): DiscoveredLocation[] {
    return this.locations.filter(
      (loc) => loc.exists && loc.readable && loc.hasBrainDir
    );
  }

  async detect(): Promise<DetectionResult> {
    const brainLocs = this.getBrainLocations();
    const warnings: string[] = [];
    for (const loc of this.locations) {
      if (loc.exists && !loc.readable && loc.error) {
        warnings.push(`${loc.label}: ${loc.error}`);
      }
    }
    return {
      detected: brainLocs.length > 0,
      locationCount: brainLocs.length,
      warnings
    };
  }

  async inspect(): Promise<StoreInspection[]> {
    const inspections: StoreInspection[] = [];

    for (const loc of this.locations) {
      if (!loc.exists || loc.kind === "app-profile") continue;

      const source: AntigravitySource =
        loc.source === "app-profile" ? "unknown" : loc.source;

      if (!loc.readable) {
        inspections.push({
          adapterId: this.id,
          source,
          storeName: `${loc.label} / brain`,
          formatFingerprint: "transcript-jsonl-v1",
          status: "inaccessible",
          sessionCount: 0,
          warnings: [loc.error ?? "Directory cannot be read"]
        });
        continue;
      }

      const brainDir = path.join(loc.path, "brain");
      const warnings: string[] = [];
      let sessionCount = 0;
      let inaccessibleCount = 0;
      let earliestAt: string | undefined;
      let latestAt: string | undefined;

      try {
        const entries = await fsp.readdir(brainDir, { withFileTypes: true });
        for (const entry of entries) {
          if (!entry.isDirectory()) continue;
          const sessionDir = path.join(brainDir, entry.name);
          const files = await resolveTranscriptFiles(sessionDir);
          if (files.length === 0) {
            // Check if permission prevented inspection
            try {
              await fsp.access(sessionDir, fs.constants.R_OK);
            } catch {
              inaccessibleCount += 1;
            }
            continue;
          }
          sessionCount += 1;
          const range = await readBoundaryTimestamps(files[0]!);
          if (range.earliest && (!earliestAt || range.earliest < earliestAt)) {
            earliestAt = range.earliest;
          }
          if (range.latest && (!latestAt || range.latest > latestAt)) {
            latestAt = range.latest;
          }
        }
      } catch (err) {
        if ((err as NodeJS.ErrnoException)?.code === "ENOENT") {
          continue;
        }
        warnings.push(`Unable to scan brain directory: ${(err as Error).message}`);
      }

      if (inaccessibleCount > 0) {
        warnings.push(
          `${inaccessibleCount} session directories could not be read due to OS/sandbox permissions.`
        );
      }

      inspections.push({
        adapterId: this.id,
        source,
        storeName: `${loc.label} / brain transcripts`,
        formatFingerprint: "transcript-jsonl-v1",
        status:
          sessionCount > 0
            ? "supported"
            : inaccessibleCount > 0
              ? "inaccessible"
              : "detected-empty",
        sessionCount,
        earliestAt,
        latestAt,
        warnings,
        details: {
          inaccessibleSessions: inaccessibleCount
        }
      });
    }

    return inspections;
  }

  async extract(options: ExtractOptions = {}): Promise<NormalizedDataset> {
    const warnings: string[] = [];
    const sessions: NormalizedSession[] = [];
    const maxFileBytes = options.maxFileBytes ?? DEFAULT_MAX_FILE_BYTES;
    const maxSessions = options.maxSessions ?? Number.POSITIVE_INFINITY;

    for (const loc of this.getBrainLocations()) {
      const source: AntigravitySource =
        loc.source === "app-profile" ? "unknown" : loc.source;
      const brainDir = path.join(loc.path, "brain");
      let entries: fs.Dirent[];

      try {
        entries = await fsp.readdir(brainDir, { withFileTypes: true });
      } catch (err) {
        warnings.push(`Cannot read ${loc.label} brain directory: ${(err as Error).message}`);
        continue;
      }

      let inaccessibleSessions = 0;

      for (const entry of entries) {
        if (sessions.length >= maxSessions) break;
        if (!entry.isDirectory()) continue;

        const sessionId = entry.name;
        const sessionDir = path.join(brainDir, sessionId);
        const transcriptFiles = await resolveTranscriptFiles(sessionDir);

        if (transcriptFiles.length === 0) {
          try {
            await fsp.access(sessionDir, fs.constants.R_OK);
          } catch {
            inaccessibleSessions += 1;
          }
          continue;
        }

        const parsed = await parseTranscriptFiles({
          sessionId,
          source,
          adapterId: this.id,
          files: transcriptFiles,
          maxFileBytes,
          dateRange: options.dateRange
        });

        warnings.push(...parsed.warnings);
        if (parsed.session) {
          sessions.push(parsed.session);
        }
      }

      if (inaccessibleSessions > 0) {
        warnings.push(
          `${loc.label}: skipped ${inaccessibleSessions} session directories blocked by permissions.`
        );
      }
    }

    return {
      schemaVersion: 1,
      generatedAt: new Date().toISOString(),
      dateRange: options.dateRange ?? {},
      sessions,
      warnings
    };
  }
}

export async function resolveTranscriptFiles(sessionDir: string): Promise<string[]> {
  const logsDir = path.join(sessionDir, ".system_generated", "logs");
  const primary = path.join(logsDir, "transcript.jsonl");
  try {
    const stat = await fsp.stat(primary);
    if (stat.isFile()) {
      return [primary];
    }
  } catch {
    // Check chunks or transcript_full
  }

  const chunksDir = path.join(logsDir, "chunks", "transcript");
  try {
    const chunkEntries = await fsp.readdir(chunksDir);
    const jsonlChunks = chunkEntries
      .filter((f) => f.endsWith(".jsonl"))
      .sort()
      .map((f) => path.join(chunksDir, f));
    if (jsonlChunks.length > 0) {
      return jsonlChunks;
    }
  } catch {
    // Fall back to transcript_full.jsonl
  }

  const fullPath = path.join(logsDir, "transcript_full.jsonl");
  try {
    const stat = await fsp.stat(fullPath);
    if (stat.isFile()) {
      return [fullPath];
    }
  } catch {
    // No supported transcript found
  }

  return [];
}

async function readBoundaryTimestamps(
  filePath: string
): Promise<{ earliest?: string; latest?: string }> {
  let earliest: string | undefined;
  let latest: string | undefined;
  try {
    const stream = fs.createReadStream(filePath, { encoding: "utf8" });
    const rl = readline.createInterface({ input: stream, crlfDelay: Infinity });
    for await (const line of rl) {
      if (!line.trim()) continue;
      const match = line.match(/"created_at"\s*:\s*"([^"]+)"/);
      if (match?.[1]) {
        const ts = normalizeUtcTimestamp(match[1]);
        if (ts) {
          if (!earliest || ts < earliest) earliest = ts;
          if (!latest || ts > latest) latest = ts;
        }
      }
    }
  } catch {
    // Ignore boundary scan failures
  }
  return { earliest, latest };
}

export function normalizeUtcTimestamp(raw: string | undefined): string | undefined {
  if (!raw || typeof raw !== "string") return undefined;
  const ms = Date.parse(raw);
  if (Number.isNaN(ms)) return undefined;
  return new Date(ms).toISOString();
}

export async function parseTranscriptFiles(params: {
  sessionId: string;
  source: AntigravitySource;
  adapterId: string;
  files: string[];
  maxFileBytes?: number;
  dateRange?: { from?: string; to?: string };
}): Promise<{ session: NormalizedSession | null; warnings: string[] }> {
  const warnings: string[] = [];
  const events: NormalizedEvent[] = [];
  const maxBytes = params.maxFileBytes ?? DEFAULT_MAX_FILE_BYTES;
  const workspaceVotes = new Map<string, { label: string; count: number }>();

  const signals: SessionSignals = {
    toolCallCounts: {},
    categoryMatches: {
      coding: 0,
      debugging: 0,
      refactoring: 0,
      testing: 0,
      research: 0,
      documentation: 0
    }
  };

  let startedAt: string | undefined;
  let endedAt: string | undefined;
  let invalidLineCount = 0;

  for (const filePath of params.files) {
    try {
      const stat = await fsp.stat(filePath);
      if (stat.size > maxBytes) {
        warnings.push(
          `Session ${params.sessionId.slice(0, 8)}: skipped oversized transcript file (${stat.size} bytes > limit ${maxBytes}).`
        );
        continue;
      }
    } catch (err) {
      warnings.push(
        `Session ${params.sessionId.slice(0, 8)}: could not stat transcript (${(err as Error).message}).`
      );
      continue;
    }

    const stream = fs.createReadStream(filePath, { encoding: "utf8" });
    const rl = readline.createInterface({ input: stream, crlfDelay: Infinity });

    let lineNum = 0;
    for await (const rawLine of rl) {
      lineNum += 1;
      const trimmed = rawLine.trim();
      if (!trimmed) continue;

      let parsedJson: unknown;
      try {
        parsedJson = JSON.parse(trimmed);
      } catch {
        invalidLineCount += 1;
        continue;
      }

      const validated = TranscriptLineSchema.safeParse(parsedJson);
      if (!validated.success) {
        invalidLineCount += 1;
        continue;
      }

      const row = validated.data;
      const ts = normalizeUtcTimestamp(row.created_at);
      if (row.created_at && !ts) {
        warnings.push(
          `Session ${params.sessionId.slice(0, 8)}: ignored invalid timestamp on line ${lineNum}.`
        );
      }

      if (ts) {
        if (!startedAt || ts < startedAt) startedAt = ts;
        if (!endedAt || ts > endedAt) endedAt = ts;
      }

      const role = mapTranscriptRole(row.source, row.type);

      // Extract non-text behavioral signals in-memory only
      if (role === "user") {
        classifyPromptSignals(row.content, signals.categoryMatches);
      }

      if (
        row.type === "ERROR_MESSAGE" ||
        row.error !== undefined ||
        row.error_code !== undefined ||
        (typeof row.exit_code === "number" && row.exit_code !== 0)
      ) {
        signals.categoryMatches.debugging += 1;
      }

      const toolNames: string[] = [];
      if (Array.isArray(row.tool_calls)) {
        for (const tc of row.tool_calls) {
          if (typeof tc.name === "string" && tc.name.trim()) {
            const name = tc.name.trim();
            toolNames.push(name);
            signals.toolCallCounts[name] = (signals.toolCallCounts[name] ?? 0) + 1;
          }
        }
      }

      // Older IDE transcripts encode tool steps via `type` without populating `tool_calls`
      if (toolNames.length === 0 && typeof row.type === "string" && STEP_TOOL_TYPES.has(row.type)) {
        const mappedTool = row.type.toLowerCase();
        toolNames.push(mappedTool);
        signals.toolCallCounts[mappedTool] = (signals.toolCallCounts[mappedTool] ?? 0) + 1;
      }

      const candidatePaths = extractPathsFromTranscriptLine(
        role === "user" ? row.content : undefined,
        row.tool_calls
      );
      for (const cp of candidatePaths) {
        const ws = extractWorkspaceFromPath(cp);
        if (ws) {
          const prev = workspaceVotes.get(ws.workspaceId);
          workspaceVotes.set(ws.workspaceId, {
            label: ws.workspaceLabel,
            count: (prev?.count ?? 0) + 1
          });
        }
      }

      const stepIdx = typeof row.step_index === "number" ? row.step_index : lineNum - 1;
      const cachedTokens =
        typeof row.cache_read_tokens === "number"
          ? row.cache_read_tokens
          : typeof row.cached_tokens === "number"
            ? row.cached_tokens
            : undefined;
      const reasoningTokens =
        typeof row.reasoning_tokens === "number"
          ? row.reasoning_tokens
          : typeof row.thought_tokens === "number"
            ? row.thought_tokens
            : undefined;

      events.push({
        id: `${params.sessionId}:${stepIdx}:${events.length}`,
        sessionId: params.sessionId,
        stepIndex: row.step_index,
        timestamp: ts,
        role,
        model: typeof row.model === "string" && row.model.trim() ? row.model.trim() : undefined,
        eventType: typeof row.type === "string" ? row.type : undefined,
        promptTokens: typeof row.input_tokens === "number" ? row.input_tokens : undefined,
        outputTokens: typeof row.output_tokens === "number" ? row.output_tokens : undefined,
        cachedTokens,
        reasoningTokens,
        toolNames: toolNames.length > 0 ? toolNames : undefined
      });
    }
  }

  if (invalidLineCount > 0) {
    warnings.push(
      `Session ${params.sessionId.slice(0, 8)}: skipped ${invalidLineCount} malformed or truncated JSONL line(s).`
    );
  }

  if (events.length === 0) {
    return { session: null, warnings };
  }

  // Pick top-voted workspace for this session
  let workspaceId: string | undefined;
  let workspaceLabel: string | undefined;
  let bestVotes = 0;
  for (const [id, info] of workspaceVotes.entries()) {
    if (info.count > bestVotes) {
      bestVotes = info.count;
      workspaceId = id;
      workspaceLabel = info.label;
    }
  }

  return {
    session: {
      id: params.sessionId,
      source: params.source,
      adapterId: params.adapterId,
      startedAt,
      endedAt,
      workspaceId,
      workspaceLabel,
      events,
      signals
    },
    warnings
  };
}

const STEP_TOOL_TYPES = new Set([
  "CODE_ACTION",
  "RUN_COMMAND",
  "VIEW_FILE",
  "LIST_DIRECTORY",
  "GREP_SEARCH",
  "SEARCH_WEB",
  "READ_URL_CONTENT",
  "BROWSER_SUBAGENT",
  "GENERATE_IMAGE",
  "ASK_QUESTION"
]);

function mapTranscriptRole(
  source: string | undefined,
  type: string | undefined
): NormalizedEvent["role"] {
  if (type === "USER_INPUT") return "user";
  if (source === "SYSTEM") return "system";
  if (type === "PLANNER_RESPONSE") return "assistant";
  if (type === "GENERIC" || (type && STEP_TOOL_TYPES.has(type))) return "tool";
  if (source === "USER_EXPLICIT") return "user";
  if (source === "MODEL") return "assistant";
  return "unknown";
}
