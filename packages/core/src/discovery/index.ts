import os from "node:os";
import path from "node:path";
import fs from "node:fs/promises";
import type { AntigravitySource } from "@agy-wrapped/shared";

export interface CandidateLocation {
  id: string;
  source: AntigravitySource | "app-profile";
  kind: "gemini-root" | "app-profile" | "custom";
  path: string;
  label: string;
  fromOverride: boolean;
}

export interface DiscoveredLocation extends CandidateLocation {
  exists: boolean;
  readable: boolean;
  error?: string;
  subdirectories: string[];
  hasBrainDir: boolean;
  hasConversationsDir: boolean;
  hasSummaryDb: boolean;
  hasSummaryProto: boolean;
}

export interface DiscoveryOptions {
  homeDir?: string;
  platform?: NodeJS.Platform;
  env?: Record<string, string | undefined>;
  extraDataDirs?: string[];
  onlyExtraDataDirs?: boolean;
}

export function getCandidateLocations(options: DiscoveryOptions = {}): CandidateLocation[] {
  const homeDir = options.homeDir ?? os.homedir();
  const platform = options.platform ?? process.platform;
  const env = options.env ?? process.env;
  const candidates: CandidateLocation[] = [];
  const seen = new Set<string>();

  const pushUnique = (item: CandidateLocation) => {
    const normalized = path.resolve(item.path);
    if (!seen.has(normalized)) {
      seen.add(normalized);
      candidates.push({ ...item, path: normalized });
    }
  };

  // 1. Explicit CLI overrides
  if (options.extraDataDirs) {
    options.extraDataDirs.forEach((dir, idx) => {
      if (dir.trim()) {
        pushUnique({
          id: `custom-${idx}`,
          source: inferSourceFromPath(dir),
          kind: "custom",
          path: dir.trim(),
          label: `Custom data directory (${path.basename(path.resolve(dir.trim()))})`,
          fromOverride: true
        });
      }
    });
  }

  if (options.onlyExtraDataDirs && candidates.length > 0) {
    return candidates;
  }

  // 2. Environment overrides
  const envList = env.ANTIGRAVITY_DATA_DIRS;
  if (envList) {
    const sep = platform === "win32" ? ";" : ":";
    envList
      .split(sep)
      .map((s) => s.trim())
      .filter(Boolean)
      .forEach((dir, idx) => {
        pushUnique({
          id: `env-list-${idx}`,
          source: inferSourceFromPath(dir),
          kind: "custom",
          path: dir,
          label: "ANTIGRAVITY_DATA_DIRS override",
          fromOverride: true
        });
      });
  }

  if (env.AGY_WRAPPED_DATA_DIR?.trim()) {
    pushUnique({
      id: "env-agy-wrapped-data-dir",
      source: inferSourceFromPath(env.AGY_WRAPPED_DATA_DIR),
      kind: "custom",
      path: env.AGY_WRAPPED_DATA_DIR.trim(),
      label: "AGY_WRAPPED_DATA_DIR override",
      fromOverride: true
    });
  }

  const geminiRoot = env.ANTIGRAVITY_HOME?.trim()
    ? path.resolve(env.ANTIGRAVITY_HOME.trim())
    : path.join(homeDir, ".gemini");

  // 3. Standard ~/.gemini/* roots
  pushUnique({
    id: "gemini-hub",
    source: "hub",
    kind: "gemini-root",
    path: path.join(geminiRoot, "antigravity"),
    label: "Antigravity Desktop / Hub (~/.gemini/antigravity)",
    fromOverride: Boolean(env.ANTIGRAVITY_HOME)
  });

  pushUnique({
    id: "gemini-ide",
    source: "ide",
    kind: "gemini-root",
    path: path.join(geminiRoot, "antigravity-ide"),
    label: "Antigravity IDE (~/.gemini/antigravity-ide)",
    fromOverride: Boolean(env.ANTIGRAVITY_HOME)
  });

  pushUnique({
    id: "gemini-cli",
    source: "cli",
    kind: "gemini-root",
    path: path.join(geminiRoot, "antigravity-cli"),
    label: "Antigravity CLI (~/.gemini/antigravity-cli)",
    fromOverride: Boolean(env.ANTIGRAVITY_HOME)
  });

  // 4. OS-specific application profile folders
  if (platform === "win32") {
    const appData = env.APPDATA || path.join(homeDir, "AppData", "Roaming");
    pushUnique({
      id: "win-appdata-antigravity",
      source: "app-profile",
      kind: "app-profile",
      path: path.join(appData, "Antigravity"),
      label: "Windows App Profile (%APPDATA%\\Antigravity)",
      fromOverride: false
    });
    pushUnique({
      id: "win-appdata-antigravity-ide",
      source: "app-profile",
      kind: "app-profile",
      path: path.join(appData, "Antigravity IDE"),
      label: "Windows IDE Profile (%APPDATA%\\Antigravity IDE)",
      fromOverride: false
    });
  } else if (platform === "darwin") {
    const appSupport = path.join(homeDir, "Library", "Application Support");
    pushUnique({
      id: "mac-app-support-antigravity",
      source: "app-profile",
      kind: "app-profile",
      path: path.join(appSupport, "Antigravity"),
      label: "macOS App Profile (~/Library/Application Support/Antigravity)",
      fromOverride: false
    });
    pushUnique({
      id: "mac-app-support-antigravity-ide",
      source: "app-profile",
      kind: "app-profile",
      path: path.join(appSupport, "Antigravity IDE"),
      label: "macOS IDE Profile (~/Library/Application Support/Antigravity IDE)",
      fromOverride: false
    });
  } else {
    const xdgConfig = env.XDG_CONFIG_HOME?.trim() || path.join(homeDir, ".config");
    pushUnique({
      id: "linux-config-antigravity",
      source: "app-profile",
      kind: "app-profile",
      path: path.join(xdgConfig, "Antigravity"),
      label: "Linux App Profile (~/.config/Antigravity)",
      fromOverride: false
    });
    pushUnique({
      id: "linux-config-antigravity-ide",
      source: "app-profile",
      kind: "app-profile",
      path: path.join(xdgConfig, "Antigravity IDE"),
      label: "Linux IDE Profile (~/.config/Antigravity IDE)",
      fromOverride: false
    });
  }

  return candidates;
}

export function inferSourceFromPath(targetPath: string): AntigravitySource {
  const lower = targetPath.toLowerCase();
  if (lower.includes("antigravity-ide") || lower.includes("antigravity ide")) {
    return "ide";
  }
  if (lower.includes("antigravity-cli") || lower.includes("agy-cli")) {
    return "cli";
  }
  if (lower.includes("antigravity")) {
    return "hub";
  }
  return "unknown";
}

async function existsQuiet(target: string): Promise<boolean> {
  try {
    await fs.access(target);
    return true;
  } catch {
    return false;
  }
}

export async function discoverLocations(
  options: DiscoveryOptions = {}
): Promise<DiscoveredLocation[]> {
  const candidates = getCandidateLocations(options);
  const results: DiscoveredLocation[] = [];

  for (const candidate of candidates) {
    let exists = false;
    let readable = false;
    let error: string | undefined;
    let subdirectories: string[] = [];

    try {
      const stat = await fs.stat(candidate.path);
      exists = stat.isDirectory();
      if (exists) {
        const entries = await fs.readdir(candidate.path, { withFileTypes: true });
        readable = true;
        subdirectories = entries.filter((e) => e.isDirectory()).map((e) => e.name);
      }
    } catch (err) {
      const code = (err as NodeJS.ErrnoException)?.code;
      if (code === "ENOENT") {
        exists = false;
      } else {
        exists = true;
        readable = false;
        error = code ? `${code}: cannot read directory` : String(err);
      }
    }

    const hasBrainDir = readable && (await existsQuiet(path.join(candidate.path, "brain")));
    const hasConversationsDir =
      readable && (await existsQuiet(path.join(candidate.path, "conversations")));
    const hasSummaryDb =
      readable && (await existsQuiet(path.join(candidate.path, "conversation_summaries.db")));
    const hasSummaryProto =
      readable && (await existsQuiet(path.join(candidate.path, "agyhub_summaries_proto.pb")));

    results.push({
      ...candidate,
      exists,
      readable,
      error,
      subdirectories,
      hasBrainDir,
      hasConversationsDir,
      hasSummaryDb,
      hasSummaryProto
    });
  }

  return results;
}
