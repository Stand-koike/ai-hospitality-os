import { execSync } from "node:child_process";

const dbUrl = process.env.DATABASE_URL ?? "file:./data/app.db";
if (!process.env.SKIP_ISOLATED) {
  console.log(`Using DATABASE_URL=${dbUrl} (set SKIP_ISOLATED=1 to skip migrate)`);
}

if (!process.env.SKIP_ISOLATED) {
  process.env.DATABASE_URL = dbUrl;
  execSync("npm run db:migrate", { stdio: "inherit", cwd: process.cwd() });
}

import { seedRecognitionPilot } from "./lib/seed-recognition-pilot";

const result = seedRecognitionPilot();
console.log(JSON.stringify({ ok: true, ...result }, null, 2));