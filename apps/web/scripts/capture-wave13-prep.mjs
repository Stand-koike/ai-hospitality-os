import { chromium, devices } from "playwright";
import { mkdir } from "node:fs/promises";
import { readFileSync } from "node:fs";
import { execSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = dirname(fileURLToPath(import.meta.url));
if (process.env.SKIP_SCREENSHOT_SEED !== "1") {
  execSync("npx tsx scripts/seed-wave13-prep-screenshot.ts", {
    cwd: join(root, ".."),
    stdio: "inherit",
    env: {
      ...process.env,
      DATABASE_URL: process.env.DATABASE_URL ?? "file:./data/app.db",
    },
  });
}
const paths = JSON.parse(readFileSync("/tmp/wave13-screenshot-paths.json", "utf8"));
const base = process.env.SCREENSHOT_BASE ?? "http://127.0.0.1:3005";
const outDir = process.env.ARTIFACT_DIR ?? "/opt/cursor/artifacts";
await mkdir(outDir, { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage({ ...devices["iPhone 12"] });
await page.goto(`${base}${paths.prep}`, { waitUntil: "networkidle", timeout: 90000 });
await page.locator("#repeat-prep").scrollIntoViewIfNeeded();
await page.locator("#repeat-prep").screenshot({
  path: `${outDir}/wave13-prep-safety-order.png`,
});
console.log("saved wave13-prep-safety-order");
await browser.close();