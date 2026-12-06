import { buildWrappedPipeline } from "@agy-wrapped/core";
import { sanitizeReportForPublicExport } from "@agy-wrapped/shared";
import { openInBrowser } from "../open.js";
import { clearWrappedCache, writeReportOutput } from "../output.js";
import { startWrappedServer } from "../server/index.js";

export interface RunCommandOptions {
  year?: number;
  from?: string;
  to?: string;
  tz?: string;
  output?: string;
  json?: boolean;
  open?: boolean;
  port?: number;
  strictPort?: boolean;
  dataDir?: string[];
  onlyDataDir?: boolean;
  demo?: boolean;
  excludeWorkspace?: string[];
  includeTitles?: boolean;
  clearCache?: boolean;
}

export async function runWrappedCommand(options: RunCommandOptions = {}): Promise<number> {
  if (options.clearCache) {
    const res = await clearWrappedCache();
    console.log(`  ${res.cleared ? "✓" : "!"} Cleared local cache directory: ${res.path}`);
  }

  const isJsonStdout = Boolean(options.json && !options.output);

  if (!isJsonStdout) {
    console.log("");
    console.log("  ANTIGRAVITY WRAPPED");
    console.log("");
    console.log(
      options.demo
        ? "  Loading synthetic demo dataset (local only)..."
        : "  Checking your Antigravity installation (read-only, local only)..."
    );
  }

  const baseReportOptions = {
    year: options.year,
    from: options.from,
    to: options.to,
    timezone: options.tz,
    excludeWorkspaceIds: options.excludeWorkspace,
    includeTitles: options.includeTitles,
    isDemo: Boolean(options.demo)
  };

  const { scan, dataset, report } = await buildWrappedPipeline({
    ...baseReportOptions,
    demo: options.demo,
    discovery: {
      extraDataDirs: options.dataDir,
      onlyExtraDataDirs: options.onlyDataDir
    }
  });

  if (!isJsonStdout) {
    if (options.demo) {
      console.log("  ✓ Synthetic dataset prepared");
    } else {
      const anyExists = scan.locations.some((l) => l.exists);
      console.log(
        anyExists
          ? "  ✓ Installation detected"
          : "  ! No Antigravity installation found in default locations"
      );
      console.log(
        scan.supportedStoreCount > 0
          ? `  ✓ Conversation stores found (${scan.supportedStoreCount} supported)`
          : "  ! No readable supported transcript stores found"
      );
    }
    console.log(
      `  ✓ Read-only scan complete (${report.deduplication.uniqueSessions} unique sessions in ${report.period.label})`
    );
  }

  if (options.output) {
    const written = await writeReportOutput(options.output, report, {
      publicSafe: false
    });
    if (!isJsonStdout) {
      console.log(`  ✓ Report exported to ${written.reportPath}`);
    }
  }

  if (options.json) {
    const safeReport = sanitizeReportForPublicExport(report, {
      hideWorkspaceNames: false,
      hideSessionTitles: true
    });
    console.log(JSON.stringify(safeReport, null, 2));
    return 0;
  }

  const totalSessions = report.summary.totalSessions.value ?? 0;
  if (totalSessions === 0 && !options.demo) {
    console.log("");
    console.log(`  No sessions matched period ${report.period.label}.`);
    if (scan.earliestAt && scan.latestAt) {
      console.log(
        `  Available transcript coverage: ${scan.earliestAt.slice(0, 10)} to ${scan.latestAt.slice(0, 10)}.`
      );
      console.log("  Try passing --year or --from / --to matching that coverage.");
    } else {
      console.log(
        "  Run `agy-wrapped doctor` to diagnose discovery or try `agy-wrapped --demo` to preview the Wrapped experience."
      );
    }
    if (report.warnings.length > 0) {
      console.log("");
      for (const w of report.warnings.slice(0, 5)) {
        console.log(`  Note: ${w}`);
      }
    }
    console.log("");
    return 1;
  }

  console.log("  ✓ Analytics generated");
  console.log("");

  const handle = await startWrappedServer({
    dataset,
    initialReport: report,
    baseReportOptions,
    inspections: scan.inspections,
    preferredPort: options.port,
    strictPort: options.strictPort
  });

  console.log(`  Your ${report.period.label} Wrapped is ready.`);
  console.log("");
  console.log(`  Local URL: ${handle.url}`);
  console.log("  Bound to 127.0.0.1 only · Press Ctrl+C to exit.");
  console.log("");

  if (options.open !== false) {
    await openInBrowser(handle.url);
  }

  await new Promise<void>((resolve) => {
    const shutdown = async () => {
      process.off("SIGINT", onSignal);
      process.off("SIGTERM", onSignal);
      console.log("\n  Shutting down local Wrapped server...");
      try {
        await handle.close();
      } catch {
        // Ignore close errors
      }
      resolve();
    };
    const onSignal = () => {
      void shutdown();
    };
    process.on("SIGINT", onSignal);
    process.on("SIGTERM", onSignal);
  });

  return 0;
}
