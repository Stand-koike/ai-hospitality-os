import { chromium, devices } from "playwright";
import { mkdir } from "node:fs/promises";
import { readFileSync } from "node:fs";
import { execSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = dirname(fileURLToPath(import.meta.url));
execSync("npm run db:migrate && npx tsx scripts/seed-wave18-screenshots.ts", {
  cwd: join(root, ".."),
  stdio: "inherit",
  env: {
    ...process.env,
    DATABASE_URL: process.env.DATABASE_URL ?? "file:./data/app.db",
    LAN_AI_AUTH_DISABLED: "1",
    AUTH_SESSION_SECRET: process.env.AUTH_SESSION_SECRET ?? "screenshot-dev-secret-32ch",
    STAFF_ACCESS_PIN: process.env.STAFF_ACCESS_PIN ?? "847291",
    STAFF_ADMIN_NAMES: "支配人",
  },
});
const paths = JSON.parse(readFileSync("/tmp/wave18-screenshot-paths.json", "utf8"));
const base = process.env.SCREENSHOT_BASE ?? "http://127.0.0.1:3005";
const outDir = process.env.ARTIFACT_DIR ?? "/opt/cursor/artifacts";
await mkdir(outDir, { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage({ ...devices["iPhone 12"] });

async function login() {
  await page.goto(`${base}/login`, { waitUntil: "networkidle", timeout: 90000 });
  const pinInput = page.locator('input[type="password"]');
  await pinInput.click();
  await pinInput.pressSequentially("847291", { delay: 40 });
  await page.getByPlaceholder(/田中/).fill("支配人");
  for (let i = 0; i < 50; i++) {
    const disabled = await page
      .getByRole("button", { name: /ログイン/ })
      .getAttribute("disabled");
    if (disabled === null) break;
    await page.waitForTimeout(100);
  }
  await page.getByRole("button", { name: /ログイン/ }).click();
  await page.waitForURL((url) => !url.pathname.includes("/login"), { timeout: 30000 });
  await page.waitForTimeout(400);
}

await login();
await page.goto(`${base}${paths.fujiPrep}`, { waitUntil: "domcontentloaded", timeout: 90000 });
await page.waitForSelector("#repeat-prep", { timeout: 60000 });
await page.locator("#repeat-prep").screenshot({
  path: `${outDir}/wave18-fujiwara-prep-linked.png`,
});

await page.goto(`${base}${paths.fujiUnlink}`, { waitUntil: "domcontentloaded", timeout: 90000 });
await page.waitForSelector("#repeat-prep", { timeout: 60000 });
await page.locator("#repeat-prep").screenshot({
  path: `${outDir}/wave18-fujiwara-prep-after-unlink.png`,
});

const guestId = paths.fujiCollapsed.match(/\/guests\/([^?#]+)/)?.[1] ?? "";
await page.goto(`${base}${paths.fujiHint}`, { waitUntil: "domcontentloaded", timeout: 90000 });
await page.getByPlaceholder(/自由入力/).fill("さばを食べると気持ち悪くなる");
await page.waitForTimeout(600);
await page.screenshot({ path: `${outDir}/wave18-capture-hint-typing.png`, fullPage: false });

await page.goto(
  `${base}/guests/${guestId}?allergen=saba&severity=symptoms#guest-allergies`,
  { waitUntil: "domcontentloaded", timeout: 90000 },
);
await page.waitForSelector("#guest-allergies", { timeout: 60000 });
await page.locator("#guest-allergies").screenshot({
  path: `${outDir}/wave18-allergy-prefilled-hint.png`,
});

await page.goto(`${base}${paths.fujiCollapsed}`, { waitUntil: "domcontentloaded", timeout: 90000 });
await page.waitForSelector("#guest-allergies", { timeout: 60000 });
await page.locator("#guest-allergies").screenshot({
  path: `${outDir}/wave18-allergy-collapsed.png`,
});

await page.goto(`${base}${paths.brief}`, { waitUntil: "domcontentloaded", timeout: 90000 });
await page.waitForTimeout(800);
await page.screenshot({ path: `${outDir}/wave18-brief-migration-badge.png`, fullPage: false });

await page.goto(`${base}${paths.maedaPrep}`, {
  waitUntil: "domcontentloaded",
  timeout: 90000,
});
await page.waitForSelector("#repeat-prep", { timeout: 60000 });
await page.locator("#repeat-prep").screenshot({
  path: `${outDir}/wave18-maeda-prep-restriction.png`,
});

console.log("saved wave18 screenshots");
await browser.close();