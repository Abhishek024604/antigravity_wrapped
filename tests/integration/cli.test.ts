import { execFile } from "node:child_process";
import fsp from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { describe, expect, it } from "vitest";

const execFileAsync = promisify(execFile);
const CLI_BIN = path.resolve(process.cwd(), "apps/cli/dist/index.js");
const SYNTHETIC_HOME = path.resolve(process.cwd(), "fixtures/synthetic/antigravity-home");

describe("CLI end-to-end execution", () => {
  it("runs --demo --json and --output cleanly", async () => {
    const outDir = await fsp.mkdtemp(path.join(os.tmpdir(), "agy-cli-out-"));
    try {
      const { stdout } = await execFileAsync("node", [
        CLI_BIN,
        "--demo",
        "--year",
        "2026",
        "--tz",
        "UTC",
        "--output",
        outDir,
        "--json"
      ]);

      const jsonStart = stdout.indexOf("{");
      expect(jsonStart).toBeGreaterThanOrEqual(0);
      const parsed = JSON.parse(stdout.slice(jsonStart)) as {
        isDemo: boolean;
        summary: { totalSessions: { value: number } };
      };
      expect(parsed.isDemo).toBe(true);
      expect(parsed.summary.totalSessions.value).toBeGreaterThan(50);

      const written = await fsp.readFile(path.join(outDir, "wrapped-report.json"), "utf8");
      const fileObj = JSON.parse(written) as { period: { year: number } };
      expect(fileObj.period.year).toBe(2026);
    } finally {
      await fsp.rm(outDir, { recursive: true, force: true });
    }
  });

  it("runs scan and doctor against synthetic data dirs", async () => {
    const hubDir = path.join(SYNTHETIC_HOME, ".gemini", "antigravity");
    const ideDir = path.join(SYNTHETIC_HOME, ".gemini", "antigravity-ide");

    const scanRes = await execFileAsync("node", [
      CLI_BIN,
      "scan",
      "--only-data-dir",
      "--data-dir",
      hubDir,
      ideDir,
      "--json"
    ]);
    const scanJson = JSON.parse(scanRes.stdout) as {
      supportedStoreCount: number;
      totalSupportedSessions: number;
    };
    expect(scanJson.supportedStoreCount).toBe(2);
    expect(scanJson.totalSupportedSessions).toBe(3);

    const docRes = await execFileAsync("node", [
      CLI_BIN,
      "doctor",
      "--only-data-dir",
      "--data-dir",
      hubDir,
      "--json"
    ]);
    const docJson = JSON.parse(docRes.stdout) as { supportedStoreCount: number };
    expect(docJson.supportedStoreCount).toBe(1);
  });
});
