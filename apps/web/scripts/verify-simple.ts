/**
 * Simplified pilot invariants: avoid model, brief safety, admin delete, no free-text→avoid.
 */
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { prepareIsolatedVerifyDb } from "./verify-isolated-db";

prepareIsolatedVerifyDb("simple");
if (!process.env.AUTH_SESSION_SECRET) {
  process.env.AUTH_SESSION_SECRET = "verify-test-secret-key-32chars";
}
process.env.STAFF_ADMIN_NAMES = "admin-user";

import { closeDb, getDb } from "../src/db/client";
import { createGuest } from "../src/lib/repositories/guests";
import {
  addGuestAvoidance,
  buildAvoidSafetyLines,
  listGuestAvoidances,
  promoteGuestAvoidanceConfirmed,
  softDeleteGuestAvoidance,
} from "../src/lib/repositories/guest-avoid";
import { buildTodaysBrief } from "../src/lib/brief/today";
import { buildConsolidatedSafetyLines } from "../src/lib/guests/safety-display";
import { guestAvoidAudit } from "../src/db/schema";
import { eq } from "drizzle-orm";

function assert(cond: unknown, msg: string) {
  if (!cond) throw new Error(msg);
}

const guest = createGuest({ displayName: "簡素 テスト" });
const row = addGuestAvoidance({
  guestId: guest.id,
  itemCode: "soba",
  recordedBy: "verify",
  allergyConfirmed: false,
});
assert(row.allergyConfirmed === 0, "starts unconfirmed");
const lines = buildAvoidSafetyLines(guest.id);
assert(lines.some((l) => l.includes("そば")), "safety line mentions soba");
const brief = buildTodaysBrief();
assert(brief.arrivals.length >= 0, "brief builds");

const prepLines = buildConsolidatedSafetyLines(guest.id);
assert(prepLines.length >= 1, "consolidated safety for prep/brief");

let threw403 = false;
try {
  softDeleteGuestAvoidance(row.id, "staff-nonadmin", { guestId: guest.id });
} catch (e) {
  assert(e instanceof Error && e.message === "admin_required", "staff delete blocked");
  threw403 = true;
}
assert(threw403, "staff 403 on delete");

promoteGuestAvoidanceConfirmed(row.id, "admin-user", { guestId: guest.id });
const audits = getDb()
  .select()
  .from(guestAvoidAudit)
  .where(eq(guestAvoidAudit.guestId, guest.id))
  .all();
assert(audits.some((a) => a.action === "promote_confirmed"), "promote audited");

assert(listGuestAvoidances(guest.id).some((a) => a.allergyConfirmed === 1), "confirmed row");

const srcRoot = join(__dirname, "../src");
function walk(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = join(dir, e.name);
    if (e.isDirectory()) return walk(p);
    return p.endsWith(".ts") || p.endsWith(".tsx") ? [p] : [];
  });
}
const forbidden = /registration-hint|memoCaptureHints|guess.*allerg|GUESS_PATTERNS/i;
for (const file of walk(srcRoot)) {
  if (file.includes("guest-avoid-section")) continue;
  const text = readFileSync(file, "utf8");
  assert(!forbidden.test(text), `no free-text avoid path in ${file}`);
}

const aiSummary = readFileSync(join(srcRoot, "lib/ai/guest-summary.ts"), "utf8");
assert(!/\bebi\b|item_code|allergen_code/i.test(aiSummary), "AI summary no internal codes");

console.log("verify-simple: ok");
closeDb();