import { chromium, devices } from "playwright";
import { mkdir } from "node:fs/promises";

const base = process.env.SCREENSHOT_BASE ?? "http://127.0.0.1:3004";
const outDir = process.env.ARTIFACT_DIR ?? "/opt/cursor/artifacts";

const paths = [
  { name: "wave5-brief-390x844", url: `${base}/` },
  {
    name: "wave5-resolution-390x844",
    url: `${base}/resolution/4a1e840a-70fe-44c3-a936-29f39d4581da`,
  },
  {
    name: "wave5-guest-390x844",
    url: `${base}/guests/1cbfe498-d112-4194-88f1-6b530563f6c9`,
  },
];

await mkdir(outDir, { recursive: true });

const browser = await chromium.launch();
const context = await browser.newContext({
  ...devices["iPhone 12"],
});
const page = await context.newPage();

for (const shot of paths) {
  await page.goto(shot.url, { waitUntil: "domcontentloaded", timeout: 60000 });
  await page.waitForTimeout(800);
  await page.screenshot({
    path: `${outDir}/${shot.name}.png`,
    fullPage: true,
  });
  console.log("saved", shot.name);
}

await browser.close();