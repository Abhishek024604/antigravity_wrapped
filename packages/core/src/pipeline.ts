import type {
  NormalizedDataset,
  StoreInspection,
  WrappedReport
} from "@agy-wrapped/shared";
import { AntigravitySqliteInspectorAdapter } from "./adapters/sqlite-inspector.js";
import { AntigravityStoreInventoryAdapter } from "./adapters/store-inventory.js";
import { createSyntheticDataset } from "./adapters/synthetic.js";
import { AntigravityTranscriptJsonlAdapter } from "./adapters/transcript-jsonl.js";
import type { AntigravityAdapter, ExtractOptions } from "./adapters/types.js";
import {
  generateWrappedReport,
  type ReportGenerationOptions
} from "./analytics/generate-report.js";
import {
  discoverLocations,
  type DiscoveredLocation,
  type DiscoveryOptions
} from "./discovery/index.js";

export interface ScanSummary {
  locations: DiscoveredLocation[];
  inspections: StoreInspection[];
  supportedStoreCount: number;
  totalSupportedSessions: number;
  earliestAt?: string;
  latestAt?: string;
  warnings: string[];
}

export function createDefaultAdapters(locations: DiscoveredLocation[]): AntigravityAdapter[] {
  return [
    new AntigravityTranscriptJsonlAdapter(locations),
    new AntigravitySqliteInspectorAdapter(locations),
    new AntigravityStoreInventoryAdapter(locations)
  ];
}

export async function runDiscoveryAndInspect(
  discoveryOptions: DiscoveryOptions = {}
): Promise<ScanSummary> {
  const locations = await discoverLocations(discoveryOptions);
  const adapters = createDefaultAdapters(locations);

  const inspections: StoreInspection[] = [];
  const warnings: string[] = [];

  for (const adapter of adapters) {
    const det = await adapter.detect();
    warnings.push(...det.warnings);
    const ins = await adapter.inspect();
    inspections.push(...ins);
  }

  let supportedStoreCount = 0;
  let totalSupportedSessions = 0;
  let earliestAt: string | undefined;
  let latestAt: string | undefined;

  for (const ins of inspections) {
    warnings.push(...ins.warnings);
    if (ins.status === "supported") {
      supportedStoreCount += 1;
      totalSupportedSessions += ins.sessionCount;
      if (ins.earliestAt && (!earliestAt || ins.earliestAt < earliestAt)) {
        earliestAt = ins.earliestAt;
      }
      if (ins.latestAt && (!latestAt || ins.latestAt > latestAt)) {
        latestAt = ins.latestAt;
      }
    }
  }

  return {
    locations,
    inspections,
    supportedStoreCount,
    totalSupportedSessions,
    earliestAt,
    latestAt,
    warnings: [...new Set(warnings)]
  };
}

export interface BuildReportPipelineOptions extends ReportGenerationOptions {
  discovery?: DiscoveryOptions;
  extract?: ExtractOptions;
  demo?: boolean;
}

export interface PipelineOutput {
  scan: ScanSummary;
  dataset: NormalizedDataset;
  report: WrappedReport;
}

export async function buildWrappedPipeline(
  options: BuildReportPipelineOptions = {}
): Promise<PipelineOutput> {
  if (options.demo) {
    const targetYear = options.year ?? new Date().getFullYear();
    const dataset = createSyntheticDataset(targetYear);
    const demoInspection: StoreInspection = {
      adapterId: "synthetic-demo",
      source: "hub",
      storeName: "Synthetic 2026 Demo Dataset",
      formatFingerprint: "synthetic-v1",
      status: "supported",
      sessionCount: dataset.sessions.length,
      earliestAt: `${targetYear}-01-05T00:00:00Z`,
      latestAt: `${targetYear}-12-05T23:59:59Z`,
      warnings: []
    };
    const report = generateWrappedReport(dataset, {
      ...options,
      isDemo: true,
      inspections: [demoInspection]
    });
    return {
      scan: {
        locations: [],
        inspections: [demoInspection],
        supportedStoreCount: 1,
        totalSupportedSessions: dataset.sessions.length,
        earliestAt: demoInspection.earliestAt,
        latestAt: demoInspection.latestAt,
        warnings: []
      },
      dataset,
      report
    };
  }

  const scan = await runDiscoveryAndInspect(options.discovery);
  const adapters = createDefaultAdapters(scan.locations);

  const allSessions = [];
  const allWarnings = [...scan.warnings];

  for (const adapter of adapters) {
    const ds = await adapter.extract(options.extract);
    allSessions.push(...ds.sessions);
    allWarnings.push(...ds.warnings);
  }

  const dataset: NormalizedDataset = {
    schemaVersion: 1,
    generatedAt: new Date().toISOString(),
    dateRange: options.extract?.dateRange ?? {},
    sessions: allSessions,
    warnings: [...new Set(allWarnings)]
  };

  const report = generateWrappedReport(dataset, {
    ...options,
    isDemo: false,
    inspections: scan.inspections
  });

  return {
    scan,
    dataset,
    report
  };
}
