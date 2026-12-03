import { chromium, devices } from "playwright";
import { mkdir } from "node:fs/promises";
import { readFileSync } from "node:fs";
import { execSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = dirname(fileURLToPath(import.meta.url));
const pathsFile = "/tmp/wave9-screenshot-paths.json";
if (process.env.SKIP_SCREENSHOT_SEED !== "1") {
  execSync("npx tsx scripts/seed-wave9-screenshots.ts", {
    cwd: join(root, ".."),
    stdio: "inherit",
    env: {
      ...process.env,
      LAN_AI_AUTH_DISABLED: "1",
      AUTH_SESSION_SECRET: process.env.AUTH_SESSION_SECRET ?? "screenshot-dev-secret-32ch",
      STAFF_ACCESS_PIN: process.env.STAFF_ACCESS_PIN ?? "847291",
    },
  });
}

const paths = JSON.parse(readFileSync(pathsFile, "utf8"));
const base = process.env.SCREENSHOT_BASE ?? "http://127.0.0.1:3004";
const outDir = process.env.ARTIFACT_DIR ?? "/opt/cursor/artifacts";

const shots = [
  { name: "wave9-brief-safety", url: `${base}${paths.brief}` },
  { name: "wave9-guest-safety", url: `${base}${paths.guestSafety}` },
  { name: "wave9-resolution-dup", url: `${base}${paths.resolutionDup}` },
  { name: "wave9-unlink-review", url: `${base}${paths.unlinkReview}` },
];

await mkdir(outDir, { recursive: true });

const browser = await chromium.launch();
const context = await browser.newContext({
  ...devices["iPhone 12"],
});
const page = await context.newPage();

for (const shot of shots) {
  await page.goto(shot.url, { waitUntil: "domcontentloaded", timeout: 90000 });
  await page.waitForTimeout(1200);
  await page.screenshot({
    path: `${outDir}/${shot.name}.png`,
    fullPage: true,
  });
  console.log("saved", shot.name);
}

await browser.close();