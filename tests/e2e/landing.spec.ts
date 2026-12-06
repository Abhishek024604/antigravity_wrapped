import fsp from "node:fs/promises";
import http from "node:http";
import path from "node:path";
import { expect, test } from "@playwright/test";

let server: http.Server;
let url: string;

const MIME: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml"
};

test.beforeAll(async () => {
  const distDir = path.resolve(process.cwd(), "apps/landing/dist");
  server = http.createServer(async (req, res) => {
    const reqPath = (req.url ?? "/").split("?")[0]!;
    const rel = reqPath === "/" ? "index.html" : reqPath.replace(/^\/+/, "");
    const resolved = path.resolve(distDir, rel);
    if (!resolved.startsWith(distDir)) {
      res.writeHead(403);
      res.end("Forbidden");
      return;
    }
    try {
      const data = await fsp.readFile(resolved);
      const ext = path.extname(resolved);
      res.writeHead(200, { "Content-Type": MIME[ext] ?? "application/octet-stream" });
      res.end(data);
    } catch {
      res.writeHead(404);
      res.end("Not found");
    }
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const addr = server.address() as { port: number };
  url = `http://127.0.0.1:${addr.port}`;
});

test.afterAll(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()));
});

test("renders Google-themed landing page with interactive PowerShell simulator and card showcase", async ({
  page
}) => {
  await page.goto(url);

  await expect(
    page.getByRole("heading", { name: /Your year with Antigravity, wrapped/i })
  ).toBeVisible();

  // Interactive terminal replay
  await page.getByRole("button", { name: /Replay Run/i }).click();
  await expect(page.getByText("http://127.0.0.1:4317")).toBeVisible();

  // Interactive card showcase tabs
  await page.getByRole("tab", { name: /03 · Work Rhythm/i }).click();
  await expect(page.getByText("14 DAYS")).toBeVisible();

  await page.getByRole("tab", { name: /04 · Model Mix/i }).click();
  await page.getByRole("button", { name: "By Tokens" }).click();
  await expect(page.getByText("48.6%")).toBeVisible();

  await page.getByRole("tab", { name: /08 · Archetype/i }).click();
  await page.getByRole("button", { name: /Cycle Sample Archetype/i }).click();
  await expect(page.getByText("The Debugging Detective")).toBeVisible();

  // PowerShell vs Instant Demo shell tab toggle
  await page.getByRole("button", { name: "Instant Demo" }).click();
  await expect(page.getByText(/node apps\/cli\/dist\/index\.js --demo/).last()).toBeVisible();
});
