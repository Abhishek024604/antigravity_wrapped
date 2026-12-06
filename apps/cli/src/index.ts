#!/usr/bin/env node
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { Command } from "commander";
import { runDoctorCommand } from "./commands/doctor.js";
import { runWrappedCommand } from "./commands/run.js";
import { runScanCommand } from "./commands/scan.js";

function parseYear(val: string): number {
  const n = Number.parseInt(val, 10);
  if (!Number.isFinite(n) || n < 2000 || n > 2100) {
    throw new Error(`Invalid year: ${val}`);
  }
  return n;
}

function parsePort(val: string): number {
  const n = Number.parseInt(val, 10);
  if (!Number.isFinite(n) || n < 1 || n > 65535) {
    throw new Error(`Invalid port: ${val}`);
  }
  return n;
}

function validateDate(val: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(val)) {
    throw new Error(`Invalid date (expected YYYY-MM-DD): ${val}`);
  }
  return val;
}

export function createCliProgram(): Command {
  const program = new Command();

  program
    .name("agy-wrapped")
    .description(
      "Your year with Antigravity, wrapped. Local-first developer analytics and shareable year-in-review."
    )
    .version("0.1.0");

  program
    .option("--year <year>", "Generate Wrapped for a specific calendar year", parseYear)
    .option("--from <date>", "Custom start date (YYYY-MM-DD)", validateDate)
    .option("--to <date>", "Custom end date (YYYY-MM-DD)", validateDate)
    .option("--tz <iana>", "Display timezone override (e.g. America/Los_Angeles)")
    .option("--output <dir>", "Write generated report JSON to a directory")
    .option("--json", "Export machine-readable analytics JSON and exit")
    .option("--no-open", "Start local server without opening a browser")
    .option("--port <port>", "Preferred local loopback port (default 4317)", parsePort)
    .option("--data-dir <path...>", "Additional Antigravity data directory to scan")
    .option("--only-data-dir", "Scan only directories specified by --data-dir")
    .option("--exclude-workspace <id...>", "Workspace IDs to exclude from analytics")
    .option("--include-titles", "Include session titles when available (hidden by default)")
    .option("--clear-cache", "Delete temporary generated local cache before running")
    .option("--demo", "Launch Wrapped using the built-in synthetic 2026 demo dataset")
    .action(async (opts) => {
      const code = await runWrappedCommand({
        year: opts.year,
        from: opts.from,
        to: opts.to,
        tz: opts.tz,
        output: opts.output,
        json: opts.json,
        open: opts.open,
        port: opts.port,
        strictPort: opts.port !== undefined,
        dataDir: opts.dataDir,
        onlyDataDir: opts.onlyDataDir,
        excludeWorkspace: opts.excludeWorkspace,
        includeTitles: opts.includeTitles,
        clearCache: opts.clearCache,
        demo: opts.demo
      });
      process.exitCode = code;
    });

  program
    .command("doctor")
    .description("Diagnose Antigravity installation paths, permissions, and supported formats")
    .option("--data-dir <path...>", "Additional Antigravity data directory to inspect")
    .option("--only-data-dir", "Inspect only directories specified by --data-dir")
    .option("--json", "Output diagnostics as JSON")
    .action(async (_opts, cmd: Command) => {
      const merged = cmd.optsWithGlobals();
      const code = await runDoctorCommand({
        dataDir: merged.dataDir,
        onlyDataDir: merged.onlyDataDir,
        json: merged.json
      });
      process.exitCode = code;
    });

  program
    .command("scan")
    .description("Inspect supported conversation stores and available date coverage")
    .option("--data-dir <path...>", "Additional Antigravity data directory to inspect")
    .option("--only-data-dir", "Inspect only directories specified by --data-dir")
    .option("--json", "Output scan summary as JSON")
    .action(async (_opts, cmd: Command) => {
      const merged = cmd.optsWithGlobals();
      const code = await runScanCommand({
        dataDir: merged.dataDir,
        onlyDataDir: merged.onlyDataDir,
        json: merged.json
      });
      process.exitCode = code;
    });

  return program;
}

let isMain = false;
if (typeof process !== "undefined" && process.argv[1]) {
  try {
    const selfPath = fs.realpathSync(fileURLToPath(import.meta.url));
    const argPath = fs.realpathSync(process.argv[1]);
    isMain = selfPath === argPath;
  } catch {
    isMain = false;
  }
}

if (isMain) {
  const program = createCliProgram();
  program.parseAsync(process.argv).catch((err) => {
    console.error(`Error: ${(err as Error).message}`);
    process.exitCode = 1;
  });
}
