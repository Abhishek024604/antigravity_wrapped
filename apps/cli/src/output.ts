import fsp from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { sanitizeReportForPublicExport, type WrappedReport } from "@agy-wrapped/shared";

export const DEFAULT_CACHE_DIR = path.join(os.tmpdir(), "antigravity-wrapped-cache");

export async function writeReportOutput(
  outputDir: string,
  report: WrappedReport,
  options: { publicSafe?: boolean } = {}
): Promise<{ reportPath: string }> {
  const resolved = path.resolve(outputDir);
  await fsp.mkdir(resolved, { recursive: true });

  const toWrite =
    options.publicSafe === true
      ? sanitizeReportForPublicExport(report, {
          hideWorkspaceNames: true,
          hideSessionTitles: true
        })
      : sanitizeReportForPublicExport(report, {
          hideWorkspaceNames: false,
          hideSessionTitles: true
        });

  const reportPath = path.join(resolved, "wrapped-report.json");
  await fsp.writeFile(reportPath, JSON.stringify(toWrite, null, 2), "utf8");
  return { reportPath };
}

export async function clearWrappedCache(): Promise<{ cleared: boolean; path: string }> {
  try {
    await fsp.rm(DEFAULT_CACHE_DIR, { recursive: true, force: true });
    return { cleared: true, path: DEFAULT_CACHE_DIR };
  } catch {
    return { cleared: false, path: DEFAULT_CACHE_DIR };
  }
}
