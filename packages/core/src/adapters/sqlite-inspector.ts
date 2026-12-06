import fsp from "node:fs/promises";
import path from "node:path";
import type {
  AntigravitySource,
  NormalizedDataset,
  StoreInspection
} from "@agy-wrapped/shared";
import type { DiscoveredLocation } from "../discovery/index.js";
import type { AntigravityAdapter, DetectionResult, ExtractOptions } from "./types.js";

/**
 * Read-only SQLite store inspector using Node's built-in `node:sqlite`.
 * Inspects table schemas and row counts safely without ever modifying or guessing
 * unverified binary/protobuf payloads.
 */
export class AntigravitySqliteInspectorAdapter implements AntigravityAdapter {
  public readonly id = "antigravity-sqlite-inspector";

  constructor(private readonly locations: DiscoveredLocation[]) {}

  private async findSqliteFiles(): Promise<
    Array<{ source: AntigravitySource; label: string; dbPath: string }>
  > {
    const found: Array<{ source: AntigravitySource; label: string; dbPath: string }> = [];

    for (const loc of this.locations) {
      if (!loc.exists || !loc.readable || loc.kind === "app-profile") continue;
      const source: AntigravitySource =
        loc.source === "app-profile" ? "unknown" : loc.source;

      if (loc.hasSummaryDb) {
        found.push({
          source,
          label: `${loc.label} / conversation_summaries.db`,
          dbPath: path.join(loc.path, "conversation_summaries.db")
        });
      }

      if (loc.hasConversationsDir) {
        const convDir = path.join(loc.path, "conversations");
        try {
          const files = await fsp.readdir(convDir);
          const dbCount = files.filter((f) => f.endsWith(".db")).length;
          if (dbCount > 0) {
            const sampleDb = files.find((f) => f.endsWith(".db"));
            if (sampleDb) {
              found.push({
                source,
                label: `${loc.label} / conversations/*.db (${dbCount} databases)`,
                dbPath: path.join(convDir, sampleDb)
              });
            }
          }
        } catch {
          // Handled during inspect
        }
      }
    }

    return found;
  }

  async detect(): Promise<DetectionResult> {
    const files = await this.findSqliteFiles();
    return {
      detected: files.length > 0,
      locationCount: files.length,
      warnings: []
    };
  }

  async inspect(): Promise<StoreInspection[]> {
    const files = await this.findSqliteFiles();
    const inspections: StoreInspection[] = [];

    let sqliteModule: typeof import("node:sqlite") | null = null;
    try {
      sqliteModule = await import("node:sqlite");
    } catch {
      sqliteModule = null;
    }

    for (const item of files) {
      if (!sqliteModule) {
        inspections.push({
          adapterId: this.id,
          source: item.source,
          storeName: item.label,
          formatFingerprint: "sqlite-unverified",
          status: "detected-unsupported",
          sessionCount: 0,
          warnings: ["Node built-in node:sqlite unavailable in current runtime; skipped SQLite inspection."]
        });
        continue;
      }

      try {
        const db = new sqliteModule.DatabaseSync(item.dbPath, { readOnly: true });
        try {
          const tables = db
            .prepare("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name")
            .all() as Array<{ name: string }>;
          const tableNames = tables.map((t) => t.name);
          inspections.push({
            adapterId: this.id,
            source: item.source,
            storeName: item.label,
            formatFingerprint: `sqlite:tables[${tableNames.join(",")}]`,
            status: "detected-unsupported",
            sessionCount: 0,
            warnings: [
              `SQLite store detected with tables [${tableNames.join(", ")}]. Raw schema requires verified adapter before extraction; skipped without modifying source.`
            ],
            details: {
              tableCount: tableNames.length
            }
          });
        } finally {
          db.close();
        }
      } catch (err) {
        const msg = (err as Error).message || String(err);
        inspections.push({
          adapterId: this.id,
          source: item.source,
          storeName: item.label,
          formatFingerprint: "sqlite-inaccessible",
          status: "inaccessible",
          sessionCount: 0,
          warnings: [`Unable to open SQLite database read-only (${msg}).`]
        });
      }
    }

    return inspections;
  }

  async extract(_options?: ExtractOptions): Promise<NormalizedDataset> {
    // Never fabricate metrics from unverified SQLite schemas
    return {
      schemaVersion: 1,
      generatedAt: new Date().toISOString(),
      dateRange: {},
      sessions: [],
      warnings: []
    };
  }
}
