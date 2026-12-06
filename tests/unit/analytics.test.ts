import { describe, expect, it } from "vitest";
import {
  computeStreakMetrics,
  createSyntheticDataset,
  deduplicateSessions,
  extractWorkspaceFromPath,
  generateWrappedReport
} from "@agy-wrapped/core";
import { sanitizeReportForPublicExport, type NormalizedDataset } from "@agy-wrapped/shared";

describe("Date, Timezone, and Deduplication", () => {
  it("groups events by local calendar date in selected timezone", () => {
    // 2026-03-02T03:30:00Z is still 2026-03-01 in America/Los_Angeles (UTC-8),
    // and already 2026-03-02 in Asia/Tokyo (UTC+9).
    const dataset: NormalizedDataset = {
      schemaVersion: 1,
      generatedAt: "2026-12-06T00:00:00Z",
      dateRange: {},
      warnings: [],
      sessions: [
        {
          id: "sess-tz-1",
          source: "hub",
          adapterId: "test",
          events: [
            {
              id: "e1",
              sessionId: "sess-tz-1",
              timestamp: "2026-03-02T03:30:00Z",
              role: "user"
            }
          ]
        }
      ]
    };

    const laReport = generateWrappedReport(dataset, {
      year: 2026,
      timezone: "America/Los_Angeles"
    });
    const tokyoReport = generateWrappedReport(dataset, {
      year: 2026,
      timezone: "Asia/Tokyo"
    });

    expect(laReport.rhythm.dailyActivity[0]?.date).toBe("2026-03-01");
    expect(tokyoReport.rhythm.dailyActivity[0]?.date).toBe("2026-03-02");
  });

  it("collapses duplicate sessions across hub and ide without double-counting", () => {
    const { uniqueSessions, deduplication } = deduplicateSessions([
      {
        id: "dup-1",
        source: "ide",
        adapterId: "jsonl",
        events: [{ id: "1", sessionId: "dup-1", role: "user" }]
      },
      {
        id: "dup-1",
        source: "hub",
        adapterId: "jsonl",
        workspaceId: "ws_1234",
        workspaceLabel: "orbit",
        events: [
          { id: "1", sessionId: "dup-1", role: "user" },
          { id: "2", sessionId: "dup-1", role: "assistant", promptTokens: 500 }
        ]
      }
    ]);

    expect(uniqueSessions).toHaveLength(1);
    expect(uniqueSessions[0]?.source).toBe("hub");
    expect(uniqueSessions[0]?.events).toHaveLength(2);
    expect(deduplication.rawSessions).toBe(2);
    expect(deduplication.uniqueSessions).toBe(1);
    expect(deduplication.duplicatesCollapsed).toBe(1);
    expect(deduplication.overlappingSessionIdsCount).toBe(1);
  });
});

describe("Token Provenance, Models, Workspaces, and Streaks", () => {
  it("reports unavailable token metrics instead of fabricating zero", () => {
    const dataset: NormalizedDataset = {
      schemaVersion: 1,
      generatedAt: "2026-12-06T00:00:00Z",
      dateRange: {},
      warnings: [],
      sessions: [
        {
          id: "no-tok-1",
          source: "cli",
          adapterId: "test",
          events: [
            {
              id: "e1",
              sessionId: "no-tok-1",
              timestamp: "2026-05-01T10:00:00Z",
              role: "assistant",
              model: "gemini-3.5-flash"
            }
          ]
        }
      ]
    };

    const report = generateWrappedReport(dataset, { year: 2026, timezone: "UTC" });
    expect(report.summary.tokens.totalRecordedTokens.value).toBeNull();
    expect(report.summary.tokens.totalRecordedTokens.provenance.status).toBe("unavailable");
    expect(report.models.byRequests.value?.[0]?.sharePercent).toBe(100);
    expect(report.models.byTokens.value).toBeNull();
    expect(report.models.byTokens.provenance.status).toBe("unavailable");
    // Sparse events (< 5) should withhold hourly inference
    expect(report.rhythm.hourlyActivity.value).toBeNull();
    expect(report.rhythm.hourlyActivity.provenance.status).toBe("unavailable");
    // < 3 sessions should withhold archetype
    expect(report.archetype.archetype.value).toBeNull();
    expect(report.archetype.archetype.provenance.status).toBe("unavailable");
  });

  it("keeps request share and token share strictly separate", () => {
    const dataset: NormalizedDataset = {
      schemaVersion: 1,
      generatedAt: "2026-12-06T00:00:00Z",
      dateRange: {},
      warnings: [],
      sessions: [
        {
          id: "m1",
          source: "hub",
          adapterId: "test",
          events: [
            {
              id: "e1",
              sessionId: "m1",
              timestamp: "2026-04-01T12:00:00Z",
              role: "assistant",
              model: "fast-model",
              promptTokens: 100,
              outputTokens: 100
            },
            {
              id: "e2",
              sessionId: "m1",
              timestamp: "2026-04-01T12:01:00Z",
              role: "assistant",
              model: "fast-model",
              promptTokens: 100,
              outputTokens: 100
            },
            {
              id: "e3",
              sessionId: "m1",
              timestamp: "2026-04-01T12:02:00Z",
              role: "assistant",
              model: "deep-model",
              promptTokens: 1500,
              outputTokens: 100
            }
          ]
        }
      ]
    };

    const report = generateWrappedReport(dataset, { year: 2026, timezone: "UTC" });
    expect(report.models.topModelByRequests.value?.model).toBe("fast-model");
    expect(report.models.topModelByRequests.value?.sharePercent).toBe(66.7);
    expect(report.models.topModelByTokens.value?.model).toBe("deep-model");
    expect(report.models.topModelByTokens.value?.sharePercent).toBe(80);
  });

  it("calculates longest consecutive calendar day streaks accurately", () => {
    const metrics = computeStreakMetrics(
      [
        { date: "2026-03-28", sessions: 1, events: 2 },
        { date: "2026-03-29", sessions: 1, events: 4 },
        { date: "2026-03-30", sessions: 2, events: 6 },
        { date: "2026-04-01", sessions: 1, events: 3 },
        { date: "2026-04-02", sessions: 1, events: 5 }
      ],
      { from: "2026-01-01", to: "2026-12-31", timezone: "America/New_York" }
    );

    expect(metrics.longestStreak.value).toEqual({
      days: 3,
      startDate: "2026-03-28",
      endDate: "2026-03-30"
    });
    expect(metrics.currentStreak.value).toEqual({
      days: 2,
      startDate: "2026-04-01",
      endDate: "2026-04-02"
    });
  });

  it("extracts workspace basename safely and ignores .gemini internal paths", () => {
    expect(
      extractWorkspaceFromPath("C:\\Users\\Lenovo\\.gemini\\antigravity\\brain\\abc\\task.md")
    ).toBeNull();

    const winWs = extractWorkspaceFromPath("C:\\Users\\Alice\\orbit-cli\\src\\index.ts");
    expect(winWs?.workspaceLabel).toBe("orbit-cli");

    const docsWs = extractWorkspaceFromPath(
      "C:\\Users\\Lenovo\\Documents\\GitHub\\antigravity-wrapped\\src\\index.ts"
    );
    expect(docsWs?.workspaceLabel).toBe("antigravity-wrapped");

    const dlWs = extractWorkspaceFromPath(
      "C:\\Users\\Lenovo\\Downloads\\awesome-agent-kit\\package.json"
    );
    expect(dlWs?.workspaceLabel).toBe("awesome-agent-kit");

    // Loose file sitting inside Downloads / Documents without a project folder is ignored
    expect(extractWorkspaceFromPath("C:\\Users\\Lenovo\\Downloads\\resume.pdf")).toBeNull();
    expect(extractWorkspaceFromPath("C:\\Users\\Lenovo\\Documents\\notes.txt")).toBeNull();

    const posixWs = extractWorkspaceFromPath("/workspace/nebula-ui/src/App.tsx");
    expect(posixWs?.workspaceLabel).toBe("nebula-ui");
  });

  it("excludes workspaces and redacts labels in public export mode", () => {
    const dataset = createSyntheticDataset(2026);
    const full = generateWrappedReport(dataset, { year: 2026, timezone: "UTC" });
    const firstWs = full.availableWorkspaces[0]!;

    const filtered = generateWrappedReport(dataset, {
      year: 2026,
      timezone: "UTC",
      excludeWorkspaceIds: [firstWs.workspaceId]
    });
    expect(filtered.summary.totalSessions.value!).toBeLessThan(
      full.summary.totalSessions.value!
    );

    const sanitized = sanitizeReportForPublicExport(full, {
      hideWorkspaceNames: true,
      hideSessionTitles: true
    });
    expect(sanitized.workspaces.mostActiveWorkspace.value?.label).toMatch(/^Project /);
    expect(sanitized.longestSession.byElapsedTime.value?.title).toBeUndefined();
  });

  it("tracks observed coverage window and partial model/token session coverage accurately", () => {
    const dataset: NormalizedDataset = {
      schemaVersion: 1,
      generatedAt: "2026-12-06T00:00:00Z",
      dateRange: {},
      warnings: [],
      sessions: [
        {
          id: "older-no-model",
          source: "ide",
          adapterId: "test",
          events: [
            {
              id: "e1",
              sessionId: "older-no-model",
              timestamp: "2026-04-10T10:00:00Z",
              role: "user"
            }
          ]
        },
        {
          id: "newer-with-model-tokens",
          source: "hub",
          adapterId: "test",
          events: [
            {
              id: "e2",
              sessionId: "newer-with-model-tokens",
              timestamp: "2026-11-28T10:00:00Z",
              role: "assistant",
              model: "gemini-4-hydrogen-xhigh",
              promptTokens: 1000,
              outputTokens: 200
            }
          ]
        }
      ]
    };

    const report = generateWrappedReport(dataset, {
      year: 2026,
      timezone: "UTC",
      inspections: [
        {
          adapterId: "antigravity-store-inventory",
          source: "ide",
          storeName: "conversations/*.pb",
          formatFingerprint: "protobuf",
          status: "detected-unsupported",
          sessionCount: 12,
          warnings: []
        }
      ]
    });

    expect(report.observedCoverage.earliestDate).toBe("2026-04-10");
    expect(report.observedCoverage.latestDate).toBe("2026-11-28");
    expect(report.observedCoverage.unsupportedStoreCount).toBe(1);
    expect(report.observedCoverage.unsupportedBinarySessionFiles).toBe(12);

    expect(report.models.byRequests.provenance.measuredSessions).toBe(1);
    expect(report.models.byRequests.provenance.totalSessions).toBe(2);
    expect(report.models.byRequests.provenance.coverageRange).toEqual({
      from: "2026-11-28",
      to: "2026-11-28"
    });
    expect(report.models.byRequests.provenance.notes).toContain("1 of 2 sessions");

    expect(report.summary.tokens.totalRecordedTokens.provenance.measuredSessions).toBe(1);
    expect(report.summary.tokens.totalRecordedTokens.provenance.totalSessions).toBe(2);
    expect(report.summary.tokens.totalRecordedTokens.provenance.coverageRange).toEqual({
      from: "2026-11-28",
      to: "2026-11-28"
    });
  });
});
