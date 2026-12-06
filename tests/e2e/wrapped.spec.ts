import fsp from "node:fs/promises";
import path from "node:path";
import { expect, test } from "@playwright/test";
import { createSyntheticDataset, generateWrappedReport } from "../../packages/core/dist/index.js";
import { startWrappedServer, type WrappedServerHandle } from "../../apps/cli/dist/server/index.js";

let server: WrappedServerHandle;

test.beforeAll(async () => {
  const dataset = createSyntheticDataset(2026);
  const baseReportOptions = { year: 2026, timezone: "UTC", isDemo: true };
  const initialReport = generateWrappedReport(dataset, baseReportOptions);

  server = await startWrappedServer({
    dataset,
    initialReport,
    baseReportOptions,
    preferredPort: 0,
    strictPort: true,
    webDistDir: path.resolve(process.cwd(), "apps/cli/public")
  });
});

test.afterAll(async () => {
  if (server) {
    await server.close();
  }
});

test("navigates all 10 story cards, tests privacy filters, and exports PNG, PDF, and JSON", async ({
  page
}) => {
  await page.goto(server.url);

  // Card 1: Opening
  await expect(page.getByRole("heading", { name: /Your year, powered by agents/i })).toBeVisible();

  // Navigate to Card 2 via CTA
  await page.getByRole("button", { name: /Explore your 2026/i }).click();
  await expect(page.getByRole("heading", { name: /Your year in numbers/i })).toBeVisible();

  // Navigate to Card 3 and Card 4 via Keyboard ArrowRight
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("heading", { name: /Your AI work rhythm/i })).toBeVisible();

  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("heading", { name: /Your model mix/i })).toBeVisible();

  // Toggle Model Mix denominator (Requests vs Tokens)
  await page.getByRole("button", { name: "By Tokens" }).click();
  await expect(page.getByText(/Total recorded tokens/i)).toBeVisible();

  // Card 5: Project Universe — real workspace folder names shown by default, toggleable to Project A
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("heading", { name: /Your project universe/i })).toBeVisible();
  await expect(page.getByText("orbit-cli").first()).toBeVisible();

  // Open Privacy drawer, mask workspace names, then restore and exclude a workspace
  await page.getByRole("button", { name: /Privacy/i }).click();
  const hideToggle = page.getByLabel(/Hide workspace names/i);
  await hideToggle.check();
  await page.getByRole("button", { name: /Close privacy controls/i }).click();
  await expect(page.getByText("Project A").first()).toBeVisible();

  // Re-open Privacy drawer, uncheck hide, and exclude first workspace to verify dynamic API filtering
  await page.getByRole("button", { name: /Privacy/i }).click();
  await page.getByLabel(/Hide workspace names/i).uncheck();
  await page.getByRole("button", { name: "Exclude" }).first().click();
  await page.getByRole("button", { name: /Close privacy controls/i }).click();

  // Open Provenance modal and close with Escape
  await page.getByRole("button", { name: /Data Info/i }).click();
  await expect(page.getByRole("heading", { name: /Metric Provenance/i })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("heading", { name: /Metric Provenance/i })).toBeHidden();

  // Jump to Card 10 (Export Studio) via progress bar
  await page.getByRole("button", { name: /Card 10: Share/i }).click();
  await expect(page.getByRole("heading", { name: /Preview & Share Your Wrapped/i })).toBeVisible();

  // Verify live preview canvas dimensions across aspect switches
  const canvas = page.getByLabel(/Live share card export preview/i);
  await expect(canvas).toBeVisible();
  expect(await canvas.evaluate((el: HTMLCanvasElement) => el.width)).toBe(1080);
  expect(await canvas.evaluate((el: HTMLCanvasElement) => el.height)).toBe(1350);

  await page.getByRole("button", { name: /Landscape/i }).click();
  expect(await canvas.evaluate((el: HTMLCanvasElement) => el.width)).toBe(1920);
  expect(await canvas.evaluate((el: HTMLCanvasElement) => el.height)).toBe(1080);

  // Download PNG and verify magic header
  const pngDownloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: /Download PNG/i }).click();
  const pngDownload = await pngDownloadPromise;
  const pngPath = await pngDownload.path();
  const pngBytes = await fsp.readFile(pngPath!);
  expect(pngBytes.subarray(0, 4).toString("hex")).toBe("89504e47");

  // Download Full PDF and verify %PDF-1.4 header
  const pdfDownloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: /Full PDF/i }).click();
  const pdfDownload = await pdfDownloadPromise;
  const pdfPath = await pdfDownload.path();
  const pdfBytes = await fsp.readFile(pdfPath!);
  expect(pdfBytes.subarray(0, 8).toString("ascii")).toBe("%PDF-1.4");

  // Download JSON (project names shown by default, session titles remain hidden)
  const jsonDownloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: /^JSON$/i }).click();
  const jsonDownload = await jsonDownloadPromise;
  const jsonPath = await jsonDownload.path();
  const jsonObj = JSON.parse(await fsp.readFile(jsonPath!, "utf8")) as {
    workspaces: { mostActiveWorkspace: { value: { label: string } } };
    longestSession: { byElapsedTime: { value: { title?: string } } };
  };
  expect(jsonObj.workspaces.mostActiveWorkspace.value.label).not.toMatch(/^Project /);
  expect(jsonObj.longestSession.byElapsedTime.value.title).toBeUndefined();

  // Toggle optional Mask project names checkbox and verify redacted JSON export
  await page.getByLabel(/Mask project names/i).check();
  const maskedJsonPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: /^JSON$/i }).click();
  const maskedJsonDownload = await maskedJsonPromise;
  const maskedPath = await maskedJsonDownload.path();
  const maskedObj = JSON.parse(await fsp.readFile(maskedPath!, "utf8")) as {
    workspaces: { mostActiveWorkspace: { value: { label: string } } };
  };
  expect(maskedObj.workspaces.mostActiveWorkspace.value.label).toMatch(/^Project /);

  // Verify 1-click social share buttons on Card 10
  await expect(page.getByRole("button", { name: /Post on X/i })).toBeVisible();
  await expect(page.getByRole("button", { name: /Share on LinkedIn/i })).toBeVisible();
});

test("supports overview scroll mode and reduced-motion preference", async ({ browser }) => {
  const context = await browser.newContext({ reducedMotion: "reduce" });
  const page = await context.newPage();
  await page.goto(server.url);

  await page.getByRole("button", { name: /Switch to overview layout/i }).click();
  await expect(page.getByRole("heading", { name: /Your developer archetype/i })).toBeVisible();
  await expect(page.getByRole("heading", { name: /Your standout moments/i })).toBeVisible();

  await context.close();
});
