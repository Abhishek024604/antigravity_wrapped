import fsp from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { discoverLocations, getCandidateLocations } from "@agy-wrapped/core";

describe("Cross-platform Discovery & Overrides", () => {
  it("computes expected candidate paths on Windows, macOS, and Linux", () => {
    const win = getCandidateLocations({
      platform: "win32",
      homeDir: "C:\\Users\\Dev",
      env: { APPDATA: "C:\\Users\\Dev\\AppData\\Roaming" }
    });
    expect(win.some((c) => c.path.includes("AppData") && c.kind === "app-profile")).toBe(true);
    expect(win.some((c) => c.source === "hub")).toBe(true);
    expect(win.some((c) => c.source === "ide")).toBe(true);
    expect(win.some((c) => c.source === "cli")).toBe(true);

    const mac = getCandidateLocations({
      platform: "darwin",
      homeDir: "/Users/dev",
      env: {}
    });
    expect(mac.some((c) => c.path.includes("Application Support"))).toBe(true);

    const linux = getCandidateLocations({
      platform: "linux",
      homeDir: "/home/dev",
      env: { XDG_CONFIG_HOME: "/home/dev/.xdg" }
    });
    expect(linux.some((c) => c.path.includes(".xdg"))).toBe(true);
  });

  it("handles empty installations gracefully", async () => {
    const emptyHome = await fsp.mkdtemp(path.join(os.tmpdir(), "agy-empty-home-"));
    try {
      const results = await discoverLocations({
        homeDir: emptyHome,
        env: { APPDATA: path.join(emptyHome, "appdata") }
      });
      expect(results.every((r) => !r.exists)).toBe(true);
    } finally {
      await fsp.rm(emptyHome, { recursive: true, force: true });
    }
  });
});
