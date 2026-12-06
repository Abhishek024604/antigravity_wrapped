import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const cliRoot = path.resolve(__dirname, "..");
const distDir = path.resolve(cliRoot, "dist");

fs.mkdirSync(distDir, { recursive: true });

await build({
  entryPoints: [path.resolve(cliRoot, "src", "index.ts")],
  outfile: path.resolve(distDir, "index.js"),
  bundle: true,
  platform: "node",
  format: "esm",
  target: "node22",
  external: ["node:*", "commander", "hono", "@hono/node-server", "zod"]
});

console.log("[bundle-cli] Bundled apps/cli/src/index.ts -> apps/cli/dist/index.js");
