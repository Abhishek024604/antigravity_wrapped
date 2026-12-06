import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const cliRoot = path.resolve(__dirname, "..");
const webDist = path.resolve(cliRoot, "..", "web", "dist");
const cliPublic = path.resolve(cliRoot, "public");

if (!fs.existsSync(webDist)) {
  console.log("[copy-web] apps/web/dist not found yet; skipping copy.");
  process.exit(0);
}

fs.rmSync(cliPublic, { recursive: true, force: true });
fs.cpSync(webDist, cliPublic, { recursive: true });
console.log("[copy-web] Copied apps/web/dist -> apps/cli/public");
