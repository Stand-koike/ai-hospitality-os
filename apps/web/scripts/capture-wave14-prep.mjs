import { chromium, devices } from "playwright";
import { mkdir } from "node:fs/promises";
import { readFileSync } from "node:fs";
import { execSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = dirname(fileURLToPath(import.meta.url));
if (process.env.SKIP_SCREENSHOT_SEED !== "1") {
  execSync("npx tsx scripts/seed-wave14-prep-screenshot.ts", {
    cwd: join(root, ".."),
    stdio: "inherit",
    env: {
      ...process.env,
      DATABASE_URL: process.env.DATABASE_URL ?? "file:./data/app.db",
      LAN_AI_AUTH_DISABLED: "1",
      AUTH_SESSION_SECRET: process.env.AUTH_SESSION_SECRET ?? "screenshot-dev-secret-32ch",
      STAFF_ACCESS_PIN: process.env.STAFF_ACCESS_PIN ?? "847291",
    },
  });
}
const paths = JSON.parse(readFileSync("/tmp/wave14-screenshot-paths.json", "utf8"));
const base = process.env.SCREENSHOT_BASE ?? "http://127.0.0.1:3005";
const outDir = process.env.ARTIFACT_DIR ?? "/opt/cursor/artifacts";
await mkdir(outDir, { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage({ ...devices["iPhone 12"] });
await page.goto(`${base}${paths.fuji}`, { waitUntil: "domcontentloaded", timeout: 90000 });
await page.waitForSelector("#repeat-prep", { timeout: 60000 });
await page.locator("#repeat-prep").scrollIntoViewIfNeeded();
await page.locator("#repeat-prep").screenshot({
  path: `${outDir}/wave14-fujiwara-prep-order.png`,
});
await page.goto(`${base}${paths.sato}`, { waitUntil: "domcontentloaded", timeout: 90000 });
await page.waitForSelector("#repeat-prep", { timeout: 60000 });
await page.locator("#repeat-prep").scrollIntoViewIfNeeded();
await page.locator("#repeat-prep").screenshot({
  path: `${outDir}/wave14-peer-confirm-line.png`,
});
console.log("saved wave14 screenshots");
await browser.close();