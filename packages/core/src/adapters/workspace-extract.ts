import crypto from "node:crypto";
import type { TaskCategoryId } from "@agy-wrapped/shared";

const IGNORED_PATH_SEGMENTS = [
  "/.gemini/",
  "\\.gemini\\",
  "/appdata/",
  "\\appdata\\",
  "/program files/",
  "\\program files\\",
  "/program files (x86)/",
  "\\program files (x86)\\",
  "/windows/system32",
  "\\windows\\system32",
  "/.system_generated/",
  "\\.system_generated\\"
];

const PROJECT_SUBFOLDER_MARKERS = new Set([
  "src",
  "apps",
  "packages",
  "lib",
  "test",
  "tests",
  "spec",
  "docs",
  "scripts",
  "public",
  "components",
  "server",
  "client",
  "backend",
  "frontend"
]);

const OS_USER_CONTAINERS = new Set([
  "desktop",
  "documents",
  "my documents",
  "downloads",
  "onedrive",
  "icloud drive",
  "pictures",
  "videos",
  "music"
]);

const CONTAINER_DIRS = new Set([
  "workspace",
  "workspaces",
  "projects",
  "project",
  "repos",
  "repo",
  "repositories",
  "code",
  "dev",
  "src",
  "work",
  "git",
  "github",
  "gitlab",
  "source",
  ...OS_USER_CONTAINERS
]);

const INVALID_PROJECT_NAMES = new Set([
  ...CONTAINER_DIRS,
  "users",
  "home",
  "appdata",
  "local",
  "roaming",
  "tmp",
  "temp",
  "node_modules",
  ".git",
  ".vscode"
]);

export interface ExtractedWorkspace {
  workspaceId: string;
  workspaceLabel: string;
}

export function extractWorkspaceFromPath(rawPath: string): ExtractedWorkspace | null {
  if (!rawPath || typeof rawPath !== "string") return null;
  const cleaned = rawPath.trim().replace(/^["']|["']$/g, "");
  if (!cleaned || cleaned.length < 2) return null;

  const lower = cleaned.toLowerCase();
  if (IGNORED_PATH_SEGMENTS.some((seg) => lower.includes(seg))) {
    return null;
  }
  if (lower.startsWith("http://") || lower.startsWith("https://")) {
    return null;
  }

  // Split cross-platform paths (/ or \)
  const normalizedSlashes = cleaned.replace(/\\/g, "/");
  const segments = normalizedSlashes.split("/").filter(Boolean);
  if (segments.length === 0) return null;

  // Strip Windows drive letter (e.g. "c:")
  let startIdx = 0;
  if (/^[a-zA-Z]:$/.test(segments[0] ?? "")) {
    startIdx = 1;
  }
  const parts = segments.slice(startIdx);
  if (parts.length === 0) return null;

  // Determine project directory index:
  // 1) If path begins with Users/<name>/<project>/... or home/<name>/<project>/...
  let projectIdx = -1;
  let skippedOsContainer = false;
  const firstLower = (parts[0] ?? "").toLowerCase();
  if ((firstLower === "users" || firstLower === "home") && parts.length >= 3) {
    projectIdx = 2;
    while (
      projectIdx < parts.length &&
      CONTAINER_DIRS.has((parts[projectIdx] ?? "").toLowerCase())
    ) {
      if (OS_USER_CONTAINERS.has((parts[projectIdx] ?? "").toLowerCase())) {
        skippedOsContainer = true;
      }
      projectIdx += 1;
    }
    if (projectIdx >= parts.length) {
      return null;
    }
  } else {
    // 2) If a container directory like workspace/<project> or Documents/<project> appears
    for (let i = 0; i < parts.length - 1; i++) {
      const segLow = (parts[i] ?? "").toLowerCase();
      if (CONTAINER_DIRS.has(segLow)) {
        if (OS_USER_CONTAINERS.has(segLow)) {
          skippedOsContainer = true;
        }
        let nextIdx = i + 1;
        while (
          nextIdx < parts.length &&
          CONTAINER_DIRS.has((parts[nextIdx] ?? "").toLowerCase())
        ) {
          if (OS_USER_CONTAINERS.has((parts[nextIdx] ?? "").toLowerCase())) {
            skippedOsContainer = true;
          }
          nextIdx += 1;
        }
        projectIdx = nextIdx < parts.length ? nextIdx : -1;
        break;
      }
    }
  }

  // 3) Fallback: look right before known src/apps/packages marker
  if (projectIdx === -1) {
    for (let i = 1; i < parts.length; i++) {
      if (PROJECT_SUBFOLDER_MARKERS.has((parts[i] ?? "").toLowerCase())) {
        projectIdx = i - 1;
        break;
      }
    }
  }

  // 4) Last fallback: parent dir of a file or first meaningful dir
  if (projectIdx === -1) {
    const last = parts[parts.length - 1] ?? "";
    const hasExtension = /\.[a-zA-Z0-9]{1,8}$/.test(last);
    projectIdx = hasExtension ? Math.max(0, parts.length - 2) : Math.max(0, parts.length - 1);
  }

  const label = parts[projectIdx];
  if (!label || label.length > 100) return null;
  if (INVALID_PROJECT_NAMES.has(label.toLowerCase())) {
    return null;
  }
  // A standalone file sitting directly inside Documents/Downloads/Desktop is not a project repo
  if (
    skippedOsContainer &&
    projectIdx === parts.length - 1 &&
    /\.[a-zA-Z0-9]{1,8}$/.test(label)
  ) {
    return null;
  }

  const normalizedRoot = parts.slice(0, projectIdx + 1).join("/").toLowerCase();
  const hash = crypto.createHash("sha256").update(normalizedRoot).digest("hex").slice(0, 12);
  return {
    workspaceId: `ws_${hash}`,
    workspaceLabel: label
  };
}

export function extractPathsFromTranscriptLine(
  content: string | undefined,
  toolCalls: Array<{ name?: string; args?: Record<string, unknown> }> | undefined
): string[] {
  const paths: string[] = [];

  if (toolCalls) {
    for (const tc of toolCalls) {
      const args = tc.args;
      if (!args || typeof args !== "object") continue;
      for (const key of [
        "Path",
        "path",
        "TargetFile",
        "AbsolutePath",
        "FilePath",
        "SearchPath",
        "DirectoryPath",
        "Cwd",
        "cwd"
      ]) {
        const val = args[key];
        if (typeof val === "string" && val.trim()) {
          paths.push(val.trim().replace(/^["']|["']$/g, ""));
        }
      }
    }
  }

  if (content) {
    const activeDocMatch = content.match(/Active Document:\s*([^\r\n(]+)/i);
    if (activeDocMatch?.[1]) {
      paths.push(activeDocMatch[1].trim());
    }
    const workspaceMatch = content.match(/Active Workspaces:\s*[\r\n]+-\s*([^\r\n]+)/i);
    if (workspaceMatch?.[1]) {
      paths.push(workspaceMatch[1].trim());
    }
  }

  return paths;
}

const CATEGORY_PATTERNS: Array<{
  category: Exclude<TaskCategoryId, "other">;
  regex: RegExp;
}> = [
  {
    category: "debugging",
    regex: /\b(debug|bug|error|fix|broken|crash|exception|stack\s*trace|failing|failure|race\s*condition|issue)\b/i
  },
  {
    category: "testing",
    regex: /\b(test|tests|testing|vitest|jest|playwright|pytest|unit\s*test|e2e|coverage|assert|spec)\b/i
  },
  {
    category: "refactoring",
    regex: /\b(refactor|architecture|clean\s*up|restructure|decouple|modularize|migrate|migration|redesign)\b/i
  },
  {
    category: "documentation",
    regex: /\b(doc|docs|documentation|readme|guide|changelog|explain|comment|docstring|tutorial)\b/i
  },
  {
    category: "research",
    regex: /\b(research|investigate|explore|compare|benchmark|how\s+does|what\s+is|analyze|audit|evaluate)\b/i
  },
  {
    category: "coding",
    regex: /\b(implement|build|create|add|feature|scaffold|write|develop|endpoint|component|script)\b/i
  }
];

export function classifyPromptSignals(
  text: string | undefined,
  counts: Record<Exclude<TaskCategoryId, "other">, number>
): void {
  if (!text) return;
  // Focus on <USER_REQUEST> body if present so boilerplate metadata doesn't skew signals
  const reqMatch = text.match(/<USER_REQUEST>([\s\S]*?)<\/USER_REQUEST>/i);
  const sample = (reqMatch?.[1] ?? text).slice(0, 2000);
  for (const rule of CATEGORY_PATTERNS) {
    if (rule.regex.test(sample)) {
      counts[rule.category] += 1;
    }
  }
}
