import os from "node:os";
import { runDiscoveryAndInspect } from "@agy-wrapped/core";

export interface DoctorCommandOptions {
  dataDir?: string[];
  onlyDataDir?: boolean;
  json?: boolean;
}

export async function runDoctorCommand(options: DoctorCommandOptions = {}): Promise<number> {
  const scan = await runDiscoveryAndInspect({
    extraDataDirs: options.dataDir,
    onlyExtraDataDirs: options.onlyDataDir
  });

  if (options.json) {
    console.log(
      JSON.stringify(
        {
          os: process.platform,
          arch: process.arch,
          nodeVersion: process.version,
          homeDir: os.homedir(),
          locations: scan.locations.map((l) => ({
            id: l.id,
            source: l.source,
            exists: l.exists,
            readable: l.readable,
            hasBrainDir: l.hasBrainDir,
            hasConversationsDir: l.hasConversationsDir,
            hasSummaryDb: l.hasSummaryDb,
            hasSummaryProto: l.hasSummaryProto,
            error: l.error
          })),
          inspections: scan.inspections,
          supportedStoreCount: scan.supportedStoreCount,
          totalSupportedSessions: scan.totalSupportedSessions,
          earliestAt: scan.earliestAt,
          latestAt: scan.latestAt,
          warnings: scan.warnings
        },
        null,
        2
      )
    );
    return scan.supportedStoreCount > 0 ? 0 : 1;
  }

  console.log("");
  console.log("  ANTIGRAVITY WRAPPED — DOCTOR");
  console.log("");
  console.log(`  Platform: ${process.platform} (${process.arch}) · Node ${process.version}`);
  console.log(`  Privacy mode: Read-only inspection (zero modifications, zero network calls)`);
  console.log("");
  console.log("  Candidate locations:");

  for (const loc of scan.locations) {
    const icon = !loc.exists ? "-" : loc.readable ? "✓" : "!";
    const status = !loc.exists
      ? "not found"
      : loc.readable
        ? "readable"
        : `inaccessible (${loc.error ?? "permission denied"})`;
    console.log(`    ${icon} ${loc.label}: ${status}`);
  }

  console.log("");
  console.log("  Detected stores & format fingerprints:");
  if (scan.inspections.length === 0) {
    console.log("    - No Antigravity conversation stores found.");
  } else {
    for (const ins of scan.inspections) {
      const icon =
        ins.status === "supported"
          ? "✓"
          : ins.status === "detected-empty"
            ? "○"
            : "!";
      const coverage =
        ins.earliestAt && ins.latestAt
          ? ` (${ins.earliestAt.slice(0, 10)} .. ${ins.latestAt.slice(0, 10)})`
          : "";
      console.log(
        `    ${icon} ${ins.storeName} [${ins.formatFingerprint}] -> ${ins.status}, ${ins.sessionCount} sessions${coverage}`
      );
    }
  }

  if (scan.warnings.length > 0) {
    console.log("");
    console.log("  Notes & warnings:");
    for (const w of scan.warnings) {
      console.log(`    • ${w}`);
    }
  }

  console.log("");
  if (scan.supportedStoreCount > 0 && scan.totalSupportedSessions > 0) {
    console.log(
      `  ✓ Ready: found ${scan.totalSupportedSessions} supported transcript session(s).`
    );
    return 0;
  }

  console.log("  ! No readable supported transcript sessions were discovered.");
  console.log("  Try: agy-wrapped --data-dir <path>  or preview with  agy-wrapped --demo");
  return 1;
}
