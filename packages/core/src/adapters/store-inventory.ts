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
 * Inventories Protobuf / binary / Electron profile stores honestly without guessing
 * undocumented binary layouts or reading credential/cookie files.
 */
export class AntigravityStoreInventoryAdapter implements AntigravityAdapter {
  public readonly id = "antigravity-store-inventory";

  constructor(private readonly locations: DiscoveredLocation[]) {}

  async detect(): Promise<DetectionResult> {
    const matching = this.locations.filter(
      (loc) =>
        loc.exists &&
        (loc.hasConversationsDir || loc.hasSummaryProto || loc.kind === "app-profile")
    );
    return {
      detected: matching.length > 0,
      locationCount: matching.length,
      warnings: []
    };
  }

  async inspect(): Promise<StoreInspection[]> {
    const inspections: StoreInspection[] = [];

    for (const loc of this.locations) {
      if (!loc.exists) continue;
      const source: AntigravitySource =
        loc.source === "app-profile" ? "unknown" : loc.source;

      if (loc.kind === "app-profile") {
        inspections.push({
          adapterId: this.id,
          source,
          storeName: loc.label,
          formatFingerprint: "desktop-app-profile",
          status: loc.readable ? "detected-unsupported" : "inaccessible",
          sessionCount: 0,
          warnings: [
            loc.readable
              ? "Desktop application profile directory detected; conversation analytics use ~/.gemini/* stores instead of Electron cache/state."
              : loc.error ?? "Application profile inaccessible."
          ]
        });
        continue;
      }

      if (loc.readable && loc.hasSummaryProto) {
        inspections.push({
          adapterId: this.id,
          source,
          storeName: `${loc.label} / agyhub_summaries_proto.pb`,
          formatFingerprint: "protobuf-summary-blob",
          status: "detected-unsupported",
          sessionCount: 0,
          warnings: [
            "Binary protobuf summary file detected; unsupported without compiled .proto schema."
          ]
        });
      }

      if (loc.readable && loc.hasConversationsDir) {
        try {
          const files = await fsp.readdir(path.join(loc.path, "conversations"));
          const pbCount = files.filter((f) => f.endsWith(".pb")).length;
          if (pbCount > 0) {
            inspections.push({
              adapterId: this.id,
              source,
              storeName: `${loc.label} / conversations/*.pb`,
              formatFingerprint: "protobuf-conversation-files",
              status: "detected-unsupported",
              sessionCount: pbCount,
              warnings: [
                `${pbCount} binary .pb conversation file(s) detected; skipped (transcript.jsonl is used for verified extraction).`
              ],
              details: { pbFiles: pbCount }
            });
          }
        } catch (err) {
          inspections.push({
            adapterId: this.id,
            source,
            storeName: `${loc.label} / conversations`,
            formatFingerprint: "conversations-dir",
            status: "inaccessible",
            sessionCount: 0,
            warnings: [`Cannot inspect conversations directory: ${(err as Error).message}`]
          });
        }
      }
    }

    return inspections;
  }

  async extract(_options?: ExtractOptions): Promise<NormalizedDataset> {
    return {
      schemaVersion: 1,
      generatedAt: new Date().toISOString(),
      dateRange: {},
      sessions: [],
      warnings: []
    };
  }
}
