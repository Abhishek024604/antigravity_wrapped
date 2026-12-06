import crypto from "node:crypto";
import fs from "node:fs";
import fsp from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  AntigravitySqliteInspectorAdapter,
  AntigravityTranscriptJsonlAdapter,
  buildWrappedPipeline,
  discoverLocations,
  parseTranscriptFiles
} from "@agy-wrapped/core";

const SYNTHETIC_HOME = path.resolve(process.cwd(), "fixtures/synthetic/antigravity-home");
const COMPAT_DIR = path.resolve(process.cwd(), "fixtures/compatibility");

describe("Adapters & Read-Only Safety", () => {
  it("parses synthetic hub + ide directories and deduplicates overlapping sessions", async () => {
    const result = await buildWrappedPipeline({
      year: 2026,
      timezone: "UTC",
      discovery: {
        extraDataDirs: [
          path.join(SYNTHETIC_HOME, ".gemini", "antigravity"),
          path.join(SYNTHETIC_HOME, ".gemini", "antigravity-ide")
        ],
        onlyExtraDataDirs: true
      }
    });

    expect(result.scan.supportedStoreCount).toBe(2);
    expect(result.scan.totalSupportedSessions).toBe(3);
    // Session 11111111 exists in both hub and ide; dedup keeps the richer 4-event hub copy
    expect(result.report.deduplication.rawSessions).toBe(3);
    expect(result.report.deduplication.uniqueSessions).toBe(2);
    expect(result.report.deduplication.duplicatesCollapsed).toBe(1);
    expect(result.report.workspaces.distinctWorkspaces.value).toBe(2);
    expect(result.report.summary.tokens.totalRecordedTokens.value).toBeGreaterThan(0);
  });

  it("handles missing optional fields and unknown fields without crashing", async () => {
    const missing = await parseTranscriptFiles({
      sessionId: "compat-missing",
      source: "hub",
      adapterId: "test",
      files: [path.join(COMPAT_DIR, "missing-optional.jsonl")]
    });
    expect(missing.warnings).toHaveLength(0);
    expect(missing.session?.events).toHaveLength(2);

    const unknown = await parseTranscriptFiles({
      sessionId: "compat-unknown",
      source: "ide",
      adapterId: "test",
      files: [path.join(COMPAT_DIR, "unknown-fields.jsonl")]
    });
    expect(unknown.warnings).toHaveLength(0);
    expect(unknown.session?.events[1]?.reasoningTokens).toBe(120);
    expect(unknown.session?.events[1]?.model).toBe("gemini-next-experimental");
  });

  it("produces useful warnings on corrupt/truncated JSONL lines without failing", async () => {
    const corrupt = await parseTranscriptFiles({
      sessionId: "compat-corrupt",
      source: "cli",
      adapterId: "test",
      files: [path.join(COMPAT_DIR, "corrupt-truncated.jsonl")]
    });

    expect(corrupt.session?.events).toHaveLength(3);
    expect(corrupt.warnings.some((w) => w.includes("malformed or truncated"))).toBe(true);
    expect(corrupt.warnings.some((w) => w.includes("invalid timestamp"))).toBe(true);
  });

  it("extracts roles, step-level tool invocations, and debugging signals from legacy IDE step transcripts", async () => {
    const legacy = await parseTranscriptFiles({
      sessionId: "compat-legacy-ide",
      source: "ide",
      adapterId: "test",
      files: [path.join(COMPAT_DIR, "legacy-ide-steps.jsonl")]
    });

    expect(legacy.warnings).toHaveLength(0);
    expect(legacy.session?.workspaceLabel).toBe("auth-service");
    const userEvents = legacy.session?.events.filter((e) => e.role === "user");
    const assistantEvents = legacy.session?.events.filter((e) => e.role === "assistant");
    const toolEvents = legacy.session?.events.filter((e) => e.role === "tool");
    const systemEvents = legacy.session?.events.filter((e) => e.role === "system");

    expect(userEvents).toHaveLength(1);
    expect(assistantEvents).toHaveLength(1);
    expect(toolEvents).toHaveLength(4);
    expect(systemEvents).toHaveLength(1);
    expect(legacy.session?.signals?.toolCallCounts.run_command).toBe(1);
    expect(legacy.session?.signals?.toolCallCounts.search_web).toBe(1);
    expect(legacy.session?.signals?.categoryMatches.debugging).toBeGreaterThanOrEqual(2);
  });

  it("does not modify source transcript files or WAL SQLite databases", async () => {
    const tempDir = await fsp.mkdtemp(path.join(os.tmpdir(), "agy-ro-test-"));
    try {
      const agDir = path.join(tempDir, "antigravity");
      const logsDir = path.join(agDir, "brain", "sess-ro", ".system_generated", "logs");
      await fsp.mkdir(logsDir, { recursive: true });
      const transcriptPath = path.join(logsDir, "transcript.jsonl");
      await fsp.copyFile(
        path.join(COMPAT_DIR, "unknown-fields.jsonl"),
        transcriptPath
      );

      const { DatabaseSync } = await import("node:sqlite");
      const dbPath = path.join(agDir, "conversation_summaries.db");
      const setupDb = new DatabaseSync(dbPath);
      setupDb.exec("PRAGMA journal_mode=WAL;");
      setupDb.exec("CREATE TABLE summaries (id TEXT PRIMARY KEY, updated_at TEXT);");
      setupDb.exec("INSERT INTO summaries VALUES ('sess-ro', '2026-05-10T11:00:00Z');");
      setupDb.close();

      const beforeTranscriptHash = sha256File(transcriptPath);
      const beforeDbHash = sha256File(dbPath);

      const locations = await discoverLocations({
        extraDataDirs: [agDir],
        onlyExtraDataDirs: true
      });
      const transcriptAdapter = new AntigravityTranscriptJsonlAdapter(locations);
      const sqliteAdapter = new AntigravitySqliteInspectorAdapter(locations);

      const inspections = await sqliteAdapter.inspect();
      expect(inspections[0]?.status).toBe("detected-unsupported");
      expect(inspections[0]?.formatFingerprint).toContain("summaries");

      const extracted = await transcriptAdapter.extract();
      expect(extracted.sessions).toHaveLength(1);

      expect(sha256File(transcriptPath)).toBe(beforeTranscriptHash);
      expect(sha256File(dbPath)).toBe(beforeDbHash);
    } finally {
      await fsp.rm(tempDir, { recursive: true, force: true });
    }
  });
});

function sha256File(filePath: string): string {
  return crypto.createHash("sha256").update(fs.readFileSync(filePath)).digest("hex");
}
