/**
 * Simplified pilot invariants: avoid model, brief safety, admin delete, prior records, prep order.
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
import {
  validateAvoidOtherText,
  validateAvoidSubjectWho,
} from "../src/lib/avoid/validate-input";
import { buildPriorGuestRecords } from "../src/lib/guests/prior-records";
import { buildShortPrep } from "../src/lib/profiling/prep-short";
import { createGuestMoment } from "../src/lib/repositories/moments";
import { importCanonicalRows } from "../src/lib/import/run-import";
import { getFacilityToday } from "../src/lib/brief/timezone";
import { addFacilityDays } from "../src/lib/import/parse-date";
import { listGuests } from "../src/lib/repositories/guests";
import { DETACHED_GUEST_ID } from "../src/lib/guests/detached-guest";
import { getReservationByExternalId } from "../src/lib/repositories/reservations";
import { resolveWithNewGuest } from "../src/lib/resolution/resolve";
import { buildGuestKnowledge } from "../src/lib/guests/knowledge";
import { buildGuestAttention } from "../src/lib/guests/attention";
import { buildStayHistory, recordsForStay } from "../src/lib/guests/stay-history";
import { upsertStayPurpose } from "../src/lib/repositories/stays";
import { normalizeStayPurpose } from "../src/lib/stays/purpose-presets";

function assert(cond: unknown, msg: string) {
  if (!cond) throw new Error(msg);
}

assert(
  validateAvoidOtherText("【安全】えび").ok === false,
  "other text rejects safety marker",
);
assert(
  validateAvoidSubjectWho("お子さま").ok === true,
  "subject who ok",
);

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

createGuestMoment({
  guestId: guest.id,
  categoryId: "memory",
  summary: "庭の桜が好き",
  createdBy: "verify",
});
const prior = buildPriorGuestRecords(guest.id);
assert(
  prior.citations.some((c) => c.categoryLabel === "思い出"),
  "prior records cite display category",
);
assert(!/\bebi\b|item_code/i.test(prior.text), "prior text no internal codes");
assert(!/\bebi\b|komugi|item_code|allergen_code/i.test(prior.text), "prior output no internal codes");
assert(prior.text.includes("食べられない"), "prior lists avoid before records");

const prep = buildShortPrep(guest.id);
assert(prep.avoidLine?.includes("食べられない"), "prep order: avoid first");
assert(prep.priorRecordsLine.length > 5, "prep includes prior records");

assert(normalizeStayPurpose("  夫婦旅行  ") === "夫婦旅行", "purpose trim");
const knowledge = buildGuestKnowledge(guest.id);
assert(
  knowledge.some((g) => g.categoryLabel === "思い出" && g.items[0]?.summary === "庭の桜が好き"),
  "knowledge groups moments",
);
assert(
  !knowledge.some((g) => g.categoryId === "caution"),
  "caution excluded from knowledge accordion data",
);
createGuestMoment({
  guestId: guest.id,
  categoryId: "caution",
  summary: "騒音が苦手",
  createdBy: "verify",
});
const attn = buildGuestAttention(guest.id);
assert(
  attn.caution.some((c) => c.summary === "騒音が苦手"),
  "attention lists caution moments",
);

const aiForbidden =
  /api\.openai\.com|OPENAI_API_KEY|OPENAI_MODEL|chat\/completions/i;
const handoffForbidden =
  /handoff_notes|staff_read_marks|staff_profiles|\/unread|申し送り/;
for (const file of walk(srcRoot)) {
  const text = readFileSync(file, "utf8");
  assert(!aiForbidden.test(text), `no external AI API in ${file}`);
  assert(!handoffForbidden.test(text), `no handoff/read in ${file}`);
}

const today = getFacilityToday();
const extUnconf = `AVOID-UNCONF-${Date.now()}`;
importCanonicalRows(
  [
    {
      external_reservation_id: extUnconf,
      guest_name: "未確認 太郎",
      check_in: today,
      check_out: addFacilityDays(today, 1),
      email: "unconf@example.com",
      phone: "090-9999-8888",
    },
  ],
  "manual",
);
const resUnconf = getReservationByExternalId(extUnconf);
assert(resUnconf, "unconf reservation");
resolveWithNewGuest(resUnconf!.id, { decidedBy: "verify-admin" });
const brief2 = buildTodaysBrief(today);
assert(
  brief2.avoidUnconfirmedLine?.includes("未確認 太郎") ?? false,
  "brief single line for empty avoid list",
);
assert(
  !brief2.arrivals.some(
    (a) => a.displayName.includes("未確認") && a.safetyLines.length > 0,
  ),
  "no per-row safety when empty",
);

assert(!listGuests().some((g) => g.id === DETACHED_GUEST_ID), "detached guest hidden from list");

const purposeExt = `STAY-PURPOSE-${Date.now()}`;
importCanonicalRows(
  [
    {
      external_reservation_id: purposeExt,
      guest_name: "目的 花子",
      check_in: today,
      check_out: addFacilityDays(today, 1),
      email: "purpose@example.com",
      phone: "090-2222-1111",
    },
  ],
  "manual",
);
const purposeRes = getReservationByExternalId(purposeExt)!;
const { guestId: purposeGuestId } = resolveWithNewGuest(purposeRes.id, {
  decidedBy: "verify-admin",
});
createGuestMoment({
  guestId: purposeGuestId,
  categoryId: "favorite",
  summary: "朝風呂が好き",
  createdBy: "verify",
  relatedReservationId: purposeRes.id,
});
upsertStayPurpose({
  guestId: purposeGuestId,
  reservationId: purposeRes.id,
  checkInDate: purposeRes.checkInDate,
  checkOutDate: purposeRes.checkOutDate,
  purpose: "静養",
});
const history = buildStayHistory(purposeGuestId, today);
assert(history[0]?.purpose === "静養", "stay history purpose");
assert(history[0]?.checkInDate === today, "stay history date");
const stayRecords = recordsForStay(
  purposeGuestId,
  purposeRes.id,
  purposeRes.checkInDate,
  purposeRes.checkOutDate,
);
assert(
  stayRecords.some((e) => e.kind === "guest_moment" && e.summary === "朝風呂が好き"),
  "stay records include related moment",
);

console.log("verify-simple: ok");
closeDb();