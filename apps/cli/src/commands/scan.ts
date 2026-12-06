import { runDiscoveryAndInspect } from "@agy-wrapped/core";

export interface ScanCommandOptions {
  dataDir?: string[];
  onlyDataDir?: boolean;
  json?: boolean;
}

export async function runScanCommand(options: ScanCommandOptions = {}): Promise<number> {
  const scan = await runDiscoveryAndInspect({
    extraDataDirs: options.dataDir,
    onlyExtraDataDirs: options.onlyDataDir
  });

  if (options.json) {
    console.log(
      JSON.stringify(
        {
          supportedStoreCount: scan.supportedStoreCount,
          totalSupportedSessions: scan.totalSupportedSessions,
          earliestAt: scan.earliestAt,
          latestAt: scan.latestAt,
          inspections: scan.inspections,
          warnings: scan.warnings
        },
        null,
        2
      )
    );
    return 0;
  }

  console.log("");
  console.log("  ANTIGRAVITY WRAPPED — SCAN");
  console.log("");
  console.log(`  Supported stores: ${scan.supportedStoreCount}`);
  console.log(`  Supported sessions (pre-dedup): ${scan.totalSupportedSessions}`);
  console.log(
    `  Date coverage: ${
      scan.earliestAt && scan.latestAt
        ? `${scan.earliestAt.slice(0, 10)} to ${scan.latestAt.slice(0, 10)}`
        : "none"
    }`
  );
  console.log("");

  for (const ins of scan.inspections) {
    console.log(
      `  • ${ins.storeName} (${ins.status}, ${ins.formatFingerprint}): ${ins.sessionCount} sessions`
    );
  }

  if (scan.warnings.length > 0) {
    console.log("");
    for (const w of scan.warnings) {
      console.log(`  Warning: ${w}`);
    }
  }
  console.log("");
  return 0;
}
