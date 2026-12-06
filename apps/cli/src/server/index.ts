import crypto from "node:crypto";
import fs from "node:fs";
import fsp from "node:fs/promises";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { serve } from "@hono/node-server";
import { Hono } from "hono";
import {
  ExportRequestSchema,
  generateWrappedReport,
  type ReportGenerationOptions
} from "@agy-wrapped/core";
import {
  sanitizeReportForPublicExport,
  type NormalizedDataset,
  type StoreInspection,
  type WrappedReport
} from "@agy-wrapped/shared";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export interface StartServerOptions {
  dataset: NormalizedDataset;
  initialReport: WrappedReport;
  baseReportOptions: ReportGenerationOptions;
  inspections?: StoreInspection[];
  preferredPort?: number;
  strictPort?: boolean;
  webDistDir?: string;
}

export interface WrappedServerHandle {
  port: number;
  url: string;
  token: string;
  close: () => Promise<void>;
}

const MIME_TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".json": "application/json; charset=utf-8",
  ".woff2": "font/woff2",
  ".ico": "image/x-icon"
};

export function resolveWebDistDir(explicit?: string): string | null {
  const candidates = [
    explicit,
    path.resolve(__dirname, "../public"),
    path.resolve(__dirname, "../../public"),
    path.resolve(__dirname, "../../../web/dist"),
    path.resolve(process.cwd(), "apps/web/dist"),
    path.resolve(process.cwd(), "apps/cli/public")
  ].filter((p): p is string => Boolean(p));

  for (const dir of candidates) {
    const resolvedDir = path.resolve(dir);
    if (fs.existsSync(path.join(resolvedDir, "index.html"))) {
      return resolvedDir;
    }
  }
  return null;
}

function constantTimeTokenMatch(provided: string | undefined, expected: string): boolean {
  if (!provided) return false;
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function tryListenOnPort(port: number): Promise<number> {
  return new Promise((resolve, reject) => {
    const tester = http.createServer();
    tester.once("error", reject);
    tester.listen(port, "127.0.0.1", () => {
      const addr = tester.address();
      const boundPort = typeof addr === "object" && addr ? addr.port : port;
      tester.close(() => resolve(boundPort));
    });
  });
}

async function selectAvailablePort(
  preferredPort: number,
  strictPort: boolean
): Promise<number> {
  if (preferredPort === 0) {
    return 0;
  }
  if (strictPort) {
    return tryListenOnPort(preferredPort);
  }
  for (let offset = 0; offset < 20; offset++) {
    const candidate = preferredPort + offset;
    try {
      return await tryListenOnPort(candidate);
    } catch (err) {
      const code = (err as NodeJS.ErrnoException)?.code;
      if (code !== "EADDRINUSE" && code !== "EACCES") {
        throw err;
      }
    }
  }
  return 0;
}

export function createWrappedApp(
  options: StartServerOptions,
  boundPort?: number
): { app: Hono; token: string; webDistDir: string | null } {
  const sessionToken = crypto.randomBytes(32).toString("hex");
  const webDistDir = resolveWebDistDir(options.webDistDir);

  const isAllowedOrigin = (origin: string): boolean => {
    if (boundPort) {
      return (
        origin === `http://127.0.0.1:${boundPort}` ||
        origin === `http://localhost:${boundPort}`
      );
    }
    return /^http:\/\/(127\.0\.0\.1|localhost):\d{1,5}$/.test(origin);
  };

  const app = new Hono();

  app.use("*", async (c, next) => {
    const origin = c.req.header("origin");
    if (origin && !isAllowedOrigin(origin)) {
      return c.json({ error: "Forbidden origin" }, 403);
    }

    await next();

    c.header("X-Content-Type-Options", "nosniff");
    c.header("X-Frame-Options", "DENY");
    c.header("Referrer-Policy", "no-referrer");
    c.header(
      "Content-Security-Policy",
      "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self'; object-src 'none'; frame-ancestors 'none'"
    );
    if (origin && isAllowedOrigin(origin)) {
      c.header("Access-Control-Allow-Origin", origin);
      c.header("Vary", "Origin");
      c.header("Access-Control-Allow-Headers", "Content-Type, X-Agy-Wrapped-Token");
      c.header("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
    }
  });

  app.options("/api/*", (c) => c.body(null, 204));

  app.get("/api/health", (c) => {
    c.header("Cache-Control", "no-store");
    return c.json({
      status: "ok",
      localOnly: true,
      version: "0.1.0"
    });
  });

  app.use("/api/report*", async (c, next) => {
    const token = c.req.header("x-agy-wrapped-token");
    if (!constantTimeTokenMatch(token, sessionToken)) {
      return c.json({ error: "Unauthorized: invalid or missing local session token" }, 401);
    }
    await next();
  });

  app.use("/api/export", async (c, next) => {
    const token = c.req.header("x-agy-wrapped-token");
    if (!constantTimeTokenMatch(token, sessionToken)) {
      return c.json({ error: "Unauthorized: invalid or missing local session token" }, 401);
    }
    await next();
  });

  const buildScopedReport = (query: Record<string, string | undefined>): WrappedReport => {
    const excludeRaw = query.excludeWorkspaces;
    const fromRaw = query.from;
    const toRaw = query.to;

    const hasCustomQuery = Boolean(excludeRaw !== undefined || fromRaw || toRaw);
    if (!hasCustomQuery) {
      return options.initialReport;
    }

    const excludeWorkspaceIds = excludeRaw
      ? excludeRaw
          .split(",")
          .map((s) => s.trim())
          .filter((s) => /^ws_[a-zA-Z0-9_-]{4,64}$/.test(s))
      : options.baseReportOptions.excludeWorkspaceIds;

    const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
    const from = fromRaw && dateRegex.test(fromRaw) ? fromRaw : options.baseReportOptions.from;
    const to = toRaw && dateRegex.test(toRaw) ? toRaw : options.baseReportOptions.to;

    return generateWrappedReport(options.dataset, {
      ...options.baseReportOptions,
      from,
      to,
      excludeWorkspaceIds,
      inspections: options.inspections
    });
  };

  app.get("/api/report", (c) => {
    c.header("Cache-Control", "no-store");
    return c.json(
      buildScopedReport({
        excludeWorkspaces: c.req.query("excludeWorkspaces"),
        from: c.req.query("from"),
        to: c.req.query("to")
      })
    );
  });

  app.get("/api/report/metrics", (c) => {
    c.header("Cache-Control", "no-store");
    const report = buildScopedReport({
      excludeWorkspaces: c.req.query("excludeWorkspaces"),
      from: c.req.query("from"),
      to: c.req.query("to")
    });
    return c.json({
      period: report.period,
      summary: report.summary,
      rhythm: report.rhythm,
      models: report.models,
      workspaces: report.workspaces,
      longestSession: report.longestSession,
      taskCategories: report.taskCategories,
      archetype: report.archetype,
      standoutMoments: report.standoutMoments
    });
  });

  app.get("/api/report/stories", (c) => {
    c.header("Cache-Control", "no-store");
    const report = buildScopedReport({
      excludeWorkspaces: c.req.query("excludeWorkspaces"),
      from: c.req.query("from"),
      to: c.req.query("to")
    });
    return c.json({
      period: report.period,
      isDemo: report.isDemo,
      cards: [
        { id: "card-1", title: "The Opening", subtitle: "Your year, powered by agents." },
        { id: "card-2", title: "Your Year in Numbers", data: report.summary },
        { id: "card-3", title: "Your AI Work Rhythm", data: report.rhythm },
        { id: "card-4", title: "Your Model Mix", data: report.models },
        { id: "card-5", title: "Your Project Universe", data: report.workspaces },
        { id: "card-6", title: "Your Longest Session", data: report.longestSession },
        { id: "card-7", title: "What You Worked On", data: report.taskCategories },
        { id: "card-8", title: "Your Developer Archetype", data: report.archetype },
        { id: "card-9", title: "Your Standout Moment", data: report.standoutMoments },
        { id: "card-10", title: "Share Your Wrapped", privacyDefaults: report.privacyDefaults }
      ]
    });
  });

  app.post("/api/export", async (c) => {
    c.header("Cache-Control", "no-store");
    let rawBody: unknown;
    try {
      rawBody = await c.req.json();
    } catch {
      return c.json({ error: "Invalid JSON payload" }, 400);
    }

    const parsed = ExportRequestSchema.safeParse(rawBody);
    if (!parsed.success) {
      return c.json(
        {
          error: "Invalid export request",
          issues: parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`)
        },
        400
      );
    }

    const opts = parsed.data;
    const sanitizedReport = sanitizeReportForPublicExport(options.initialReport, {
      hideWorkspaceNames: opts.publicSafe || opts.hideWorkspaceNames,
      hideSessionTitles: opts.publicSafe || opts.hideSessionTitles,
      workspaceAliases: opts.workspaceAliases
    });

    return c.json({
      ok: true,
      cardId: opts.cardId,
      format: opts.format,
      aspect: opts.aspect,
      includeAttribution: opts.includeAttribution,
      privacyApplied: {
        hideWorkspaceNames: opts.publicSafe || opts.hideWorkspaceNames,
        hideSessionTitles: opts.publicSafe || opts.hideSessionTitles
      },
      report: sanitizedReport
    });
  });

  app.get("*", async (c) => {
    const reqPath = c.req.path;
    if (reqPath.startsWith("/api/")) {
      return c.json({ error: "Not found" }, 404);
    }

    if (!webDistDir) {
      c.header("Cache-Control", "no-store");
      return c.html(
        `<!doctype html><html><head><meta charset="utf-8"><meta name="agy-wrapped-token" content="${sessionToken}"><title>Antigravity Wrapped</title></head><body style="background:#090A0F;color:#F5F7FA;font-family:system-ui;padding:48px"><h1>Antigravity Wrapped</h1><p>Frontend bundle not built yet. Run <code>pnpm build</code> first.</p></body></html>`
      );
    }

    if (reqPath === "/" || reqPath === "/index.html") {
      const htmlPath = path.join(webDistDir, "index.html");
      const rawHtml = await fsp.readFile(htmlPath, "utf8");
      const injectedHtml = rawHtml.replace(
        "</head>",
        `  <meta name="agy-wrapped-token" content="${sessionToken}" />\n  </head>`
      );
      c.header("Cache-Control", "no-store");
      return c.html(injectedHtml);
    }

    const safeRelative = reqPath.replace(/^\/+/, "");
    const canonicalRoot = path.resolve(webDistDir);
    const resolved = path.resolve(canonicalRoot, safeRelative);
    const rel = path.relative(canonicalRoot, resolved);
    if (!rel || rel.startsWith("..") || path.isAbsolute(rel)) {
      return c.text("Forbidden", 403);
    }

    try {
      const stat = await fsp.stat(resolved);
      if (!stat.isFile()) {
        return c.text("Not found", 404);
      }
      const ext = path.extname(resolved).toLowerCase();
      const mime = MIME_TYPES[ext] ?? "application/octet-stream";
      const data = await fsp.readFile(resolved);
      c.header("Content-Type", mime);
      c.header("Cache-Control", "public, max-age=3600");
      return c.body(new Uint8Array(data));
    } catch {
      return c.text("Not found", 404);
    }
  });

  return { app, token: sessionToken, webDistDir };
}

export async function startWrappedServer(
  options: StartServerOptions
): Promise<WrappedServerHandle> {
  const preferredPort = options.preferredPort ?? 4317;
  const targetPort = await selectAvailablePort(preferredPort, Boolean(options.strictPort));

  // Build app first; dynamic port validation allows actual bound port or loopback localhost
  let activePort = targetPort;
  const { app, token } = createWrappedApp(options);

  const server = await new Promise<ReturnType<typeof serve>>((resolve, reject) => {
    const s = serve(
      {
        fetch: app.fetch,
        hostname: "127.0.0.1",
        port: targetPort
      },
      (info) => {
        activePort = info.port;
        resolve(s);
      }
    );
    s.once("error", reject);
  });

  const url = `http://127.0.0.1:${activePort}`;
  return {
    port: activePort,
    url,
    token,
    close: () =>
      new Promise<void>((resolve, reject) => {
        server.close((err) => {
          if (err) reject(err);
          else resolve();
        });
      })
  };
}
