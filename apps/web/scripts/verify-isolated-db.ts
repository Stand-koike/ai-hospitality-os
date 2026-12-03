import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { closeDb } from "../src/db/client";

/** Point verify scripts at an isolated SQLite file and apply migrations. */
export function prepareIsolatedVerifyDb(name: string) {
  closeDb();
  const base = path.join(process.cwd(), "data", `verify-${name}`);
  for (const suffix of ["", "-wal", "-shm"]) {
    try {
      fs.unlinkSync(`${base}.db${suffix}`);
    } catch {
      // ignore
    }
  }
  process.env.DATABASE_URL = `file:./data/verify-${name}.db`;
  execSync("npm run db:migrate", {
    cwd: process.cwd(),
    stdio: "pipe",
    env: { ...process.env },
  });
}