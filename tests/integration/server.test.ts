import http from "node:http";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { createSyntheticDataset, generateWrappedReport } from "@agy-wrapped/core";
import { createWrappedApp, startWrappedServer } from "../../apps/cli/src/server/index.js";

describe("Local Web Server, Port Handling & Security", () => {
  it("enforces token, origin checks, security headers, path traversal guard, and export validation", async () => {
    const dataset = createSyntheticDataset(2026);
    const baseOpts = { year: 2026, timezone: "UTC", isDemo: true };
    const report = generateWrappedReport(dataset, baseOpts);

    const { app, token } = createWrappedApp(
      {
        dataset,
        initialReport: report,
        baseReportOptions: baseOpts,
        webDistDir: path.resolve(process.cwd(), "apps/cli/public")
      },
      4317
    );

    // 1. Health endpoint works without token and sets security headers
    const healthRes = await app.request("http://127.0.0.1:4317/api/health");
    expect(healthRes.status).toBe(200);
    expect(healthRes.headers.get("x-frame-options")).toBe("DENY");
    expect(healthRes.headers.get("x-content-type-options")).toBe("nosniff");
    expect(healthRes.headers.get("referrer-policy")).toBe("no-referrer");
    expect(healthRes.headers.get("content-security-policy")).toContain("default-src 'self'");
    const healthBody = (await healthRes.json()) as { localOnly: boolean };
    expect(healthBody.localOnly).toBe(true);

    // 2. Unauthenticated API report request is rejected
    const unauthRes = await app.request("http://127.0.0.1:4317/api/report");
    expect(unauthRes.status).toBe(401);

    // 3. Cross-origin request from external site is blocked with 403
    const corsRes = await app.request("http://127.0.0.1:4317/api/report", {
      headers: {
        Origin: "https://evil.example.com",
        "X-Agy-Wrapped-Token": token
      }
    });
    expect(corsRes.status).toBe(403);

    // 4. Valid token retrieves full report and stories
    const reportRes = await app.request("http://127.0.0.1:4317/api/report", {
      headers: { "X-Agy-Wrapped-Token": token }
    });
    expect(reportRes.status).toBe(200);
    const fetched = (await reportRes.json()) as typeof report;
    expect(fetched.summary.totalSessions.value).toBe(report.summary.totalSessions.value);

    const storiesRes = await app.request("http://127.0.0.1:4317/api/report/stories", {
      headers: { "X-Agy-Wrapped-Token": token }
    });
    expect(storiesRes.status).toBe(200);
    const stories = (await storiesRes.json()) as { cards: unknown[] };
    expect(stories.cards).toHaveLength(10);

    // 5. Index HTML injects per-run token cleanly
    const indexRes = await app.request("http://127.0.0.1:4317/");
    expect(indexRes.status).toBe(200);
    const html = await indexRes.text();
    expect(html).toContain(`<meta name="agy-wrapped-token" content="${token}"`);

    // 6. Path traversal is blocked
    const traversalRes = await app.request("http://127.0.0.1:4317/../../package.json");
    expect([403, 404]).toContain(traversalRes.status);

    // 7. Export endpoint validates payloads and redacts in publicSafe mode
    const badExportRes = await app.request("http://127.0.0.1:4317/api/export", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Agy-Wrapped-Token": token
      },
      body: JSON.stringify({ cardId: "../../etc/passwd", format: "png" })
    });
    expect(badExportRes.status).toBe(400);

    const validExportRes = await app.request("http://127.0.0.1:4317/api/export", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Agy-Wrapped-Token": token
      },
      body: JSON.stringify({
        cardId: "card-5",
        format: "png",
        aspect: "portrait",
        publicSafe: true
      })
    });
    expect(validExportRes.status).toBe(200);
    const exported = (await validExportRes.json()) as {
      ok: boolean;
      report: typeof report;
    };
    expect(exported.ok).toBe(true);
    expect(exported.report.workspaces.mostActiveWorkspace.value?.label).toMatch(/^Project /);
  });

  it("binds exclusively to 127.0.0.1 and handles port conflicts safely", async () => {
    const blocker = http.createServer();
    await new Promise<void>((resolve) => blocker.listen(0, "127.0.0.1", resolve));
    const busyPort = (blocker.address() as { port: number }).port;

    const dataset = createSyntheticDataset(2026);
    const baseOpts = { year: 2026, timezone: "UTC", isDemo: true };
    const report = generateWrappedReport(dataset, baseOpts);

    try {
      const handle = await startWrappedServer({
        dataset,
        initialReport: report,
        baseReportOptions: baseOpts,
        preferredPort: busyPort,
        strictPort: false
      });
      expect(handle.url.startsWith("http://127.0.0.1:")).toBe(true);
      expect(handle.port).not.toBe(busyPort);
      await handle.close();

      await expect(
        startWrappedServer({
          dataset,
          initialReport: report,
          baseReportOptions: baseOpts,
          preferredPort: busyPort,
          strictPort: true
        })
      ).rejects.toThrow();
    } finally {
      await new Promise<void>((resolve) => blocker.close(() => resolve()));
    }
  });
});
