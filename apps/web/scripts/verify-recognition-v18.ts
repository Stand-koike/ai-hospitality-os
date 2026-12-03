/**
 * Round 18 — prep persistence, unlink structured, addendum L–Q
 */
import { prepareIsolatedVerifyDb } from "./verify-isolated-db";
import { seedRecognitionPilot } from "./lib/seed-recognition-pilot";
import { getFacilityToday } from "../src/lib/brief/timezone";
import { importCanonicalRows } from "../src/lib/import/run-import";
import { getReservationByExternalId } from "../src/lib/repositories/reservations";
import { verifyStaffLink } from "./lib/verify-link";
import {
  syncPrepChecklistRows,
  listPrepChecklistForReservation,
} from "../src/lib/repositories/prep-checklist";
import { unlinkReservationFromGuest } from "../src/lib/resolution/unlink";
import { buildTodaysBrief } from "../src/lib/brief/today";
import { createGuest } from "../src/lib/repositories/guests";
import { createGuestMoment } from "../src/lib/repositories/moments";
import {
  addGuestAllergy,
  dismissAllergyMomentMigration,
  listGuestAllergies,
  listPendingAllergyMomentMigrations,
  hasConfirmedNoAllergies,
  setConfirmedNoAllergies,
} from "../src/lib/repositories/guest-allergies";
import { draftPrepRules } from "../src/lib/profiling/prep-rules";
import { memoCaptureHints } from "../src/lib/dietary/registration-hint";
import { allergyRegistrationHint } from "../src/lib/allergies/registration-hint";
import { legacyMomentCoveredByStructuredAllergies } from "../src/lib/allergies/migration-dedupe";
import { allergenCodesImpliedByText } from "../src/lib/allergies/catalog";
import { needsAllergyCheckAtArrival } from "../src/lib/allergies/status";
import { generateCitedSuggestions } from "../src/lib/ai/cited-suggestions";
import { buildConsolidatedSafetyLines } from "../src/lib/guests/safety-display";
import { momentNeedsAllergyMigration } from "../src/lib/allergies/legacy-migration";

function assert(cond: boolean, msg: string) {
  if (!cond) throw new Error(msg);
}

function addDays(iso: string, d: number) {
  const [y, m, day] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, day + d)).toISOString().slice(0, 10);
}

export async function runRound18Verify() {
  prepareIsolatedVerifyDb("recognition-v18");
  if (!process.env.AUTH_SESSION_SECRET) {
    process.env.AUTH_SESSION_SECRET = "verify-test-secret-key-32chars";
  }
  const pilot = seedRecognitionPilot();
  const today = getFacilityToday();
  const ext = `REC-R18-FUJI-${Date.now()}`;
  importCanonicalRows(
    [
      {
        external_reservation_id: ext,
        guest_name: "藤原 修",
        check_in: today,
        check_out: addDays(today, 2),
        email: "fujiwara@example.com",
        phone: "090-1111-2222",
        guest_count: "2",
        room: "305",
        source: "直接",
        booked_at: "",
        notes: "",
      },
    ],
    "manual",
  );
  const res = getReservationByExternalId(ext)!;
  verifyStaffLink(res.id, pilot.repeatGuestId, "テスト");
  syncPrepChecklistRows(pilot.repeatGuestId, res.id);
  const prep = listPrepChecklistForReservation(res.id);
  assert(
    prep.some((p) => p.label.includes("【安全】") && p.label.includes("卵")),
    "r18-1 fuji tamago in prep_checklist_items",
  );
  assert(
    prep.some((p) => p.label.includes("そば")),
    "r18-1 fuji soba in prep_checklist",
  );

  process.env.STAFF_ADMIN_NAMES = "支配人";
  const unlinkResId = res.id;
  assert(prep.filter((p) => p.label.includes("【安全】")).length >= 2, "r18-2 prep before unlink");
  const linkedInWindow = addGuestAllergy({
    guestId: pilot.repeatGuestId,
    allergenCode: "milk",
    severity: "symptoms",
    subjectWho: "本人",
    recordedBy: "テスト",
    source: "staff",
  });
  unlinkReservationFromGuest(unlinkResId, "支配人");
  const allergiesAfter = listGuestAllergies(pilot.repeatGuestId, {
    includeUnlinkReview: true,
  });
  assert(
    allergiesAfter.some(
      (a) => a.id === linkedInWindow.id && a.unlinkReview === 1,
    ),
    "r18-2 allergy unlinkReview flag",
  );
  const unlinkLines = buildConsolidatedSafetyLines(pilot.repeatGuestId);
  assert(
    unlinkLines.some((l) => l.includes("紐付け解除後")),
    "r18-2 structured unlink header",
  );
  const r2ext = `REC-R18-FUJI2-${Date.now()}`;
  importCanonicalRows(
    [
      {
        external_reservation_id: r2ext,
        guest_name: "藤原 修",
        check_in: today,
        check_out: addDays(today, 2),
        email: "fujiwara@example.com",
        phone: "090-1111-2222",
        guest_count: "2",
        room: "306",
        source: "直接",
        booked_at: "",
        notes: "",
      },
    ],
    "manual",
  );
  const resRelink = getReservationByExternalId(r2ext)!;
  verifyStaffLink(resRelink.id, pilot.repeatGuestId, "テスト");
  syncPrepChecklistRows(pilot.repeatGuestId, resRelink.id);
  const prepAfter = listPrepChecklistForReservation(resRelink.id);
  assert(
    prepAfter.some((p) => p.label.includes("紐付け解除後")),
    "r18-2 unlink on persisted prep",
  );
  const blank = createGuest({ displayName: "Unconfirmed" });
  assert(needsAllergyCheckAtArrival(blank.id), "r18-L needs unconfirmed");
  const extU = `REC-R18-UNC-${Date.now()}`;
  importCanonicalRows(
    [
      {
        external_reservation_id: extU,
        guest_name: "Unconfirmed",
        check_in: today,
        check_out: addDays(today, 1),
        email: "unc@example.com",
        phone: "090-2222-3333",
        guest_count: "1",
        room: "101",
        source: "直接",
        booked_at: "",
        notes: "",
      },
    ],
    "manual",
  );
  const resU = getReservationByExternalId(extU)!;
  verifyStaffLink(resU.id, blank.id, "テスト");
  const prepU = draftPrepRules(blank.id, resU.id);
  const idxSafe = prepU.findIndex((p) => p.label.startsWith("【安全】"));
  const idxUnc = prepU.findIndex((p) =>
    p.label.includes("アレルギー未確認"),
  );
  assert(idxUnc >= 0 && (idxSafe < 0 || idxSafe < idxUnc), "r18-L prep unconfirmed after safety");

  const symHint = allergyRegistrationHint("さばを食べると気持ち悪くなる");
  assert(Boolean(symHint?.guessedCode), "r18-L symptom hint");

  assert(
    !memoCaptureHints("カニは食べられない（本人の好み）").allergy,
    "r18-M no hint preference tag",
  );
  assert(
    allergyRegistrationHint("エビ（アレルギーではない）") === null,
    "r18-M no hint not-allergy tag",
  );

  const migGuest = createGuest({ displayName: "MigCat" });
  const mAvoid = createGuestMoment({
    guestId: migGuest.id,
    categoryId: "avoid_dislikes",
    summary: "ヨーグルトで下痢（未移行）",
    createdBy: "テスト",
  });
  assert(momentNeedsAllergyMigration(mAvoid), "r18-N avoid migration eligible");
  assert(
    listPendingAllergyMomentMigrations(migGuest.id).length === 1,
    "r18-N pending avoid",
  );
  dismissAllergyMomentMigration(mAvoid.id, "テスト");
  assert(
    listPendingAllergyMomentMigrations(migGuest.id).length === 0,
    "r18-N dismiss non-health",
  );

  const ebiOnly = createGuest({ displayName: "DedupeShell" });
  addGuestAllergy({
    guestId: ebiOnly.id,
    allergenCode: "ebi",
    severity: "symptoms",
    subjectWho: "本人",
    recordedBy: "テスト",
    source: "profile",
  });
  const shellText = "甲殻類アレルギー";
  assert(
    !legacyMomentCoveredByStructuredAllergies(
      listGuestAllergies(ebiOnly.id),
      shellText,
      "本人",
    ),
    "r18-8 ebi only not cover koukaku text",
  );
  const implied = allergenCodesImpliedByText(shellText);
  assert(implied.has("ebi") && implied.has("kani"), "r18-8 implied both");

  const aiGuest = createGuest({ displayName: "AiClean" });
  addGuestAllergy({
    guestId: aiGuest.id,
    allergenCode: "tamago",
    severity: "symptoms",
    subjectWho: "本人",
    recordedBy: "テスト",
    source: "profile",
  });
  createGuestMoment({
    guestId: aiGuest.id,
    categoryId: "food_drink",
    summary: "カニ重度（本人申告）",
    createdBy: "テスト",
  });
  for (let i = 0; i < 4; i++) {
    createGuestMoment({
      guestId: aiGuest.id,
      categoryId: "food_drink",
      summary: `好み${i}`,
      createdBy: "テスト",
    });
  }
  const ai = await generateCitedSuggestions(aiGuest.id);
  assert(
    !ai.suggestions.some((s) => s.text.includes("tamago")),
    "r18-P no tamago code",
  );
  assert(
    !ai.suggestions.some(
      (s) => s.text.includes("カニ重度") && s.text.includes("好み"),
    ),
    "r18-P no crab as food pref",
  );

  const brief = buildTodaysBrief(today);
  const row = [...brief.arrivals, ...brief.departures].find(
    (r) => r.guestId === blank.id,
  );
  assert(row?.allergyUnconfirmed === true, "r18-L brief unconfirmed flag");

  const qGuest = createGuest({ displayName: "NoneQ" });
  const mQ = createGuestMoment({
    guestId: qGuest.id,
    categoryId: "other_notable",
    summary: "アレルギーなし（本人申告）",
    createdBy: "テスト",
  });
  assert(momentNeedsAllergyMigration(mQ), "r18-Q other_notable migration");
  assert(
    listPendingAllergyMomentMigrations(qGuest.id).length === 1,
    "r18-Q pending negation",
  );
  setConfirmedNoAllergies(qGuest.id, "テスト");
  dismissAllergyMomentMigration(mQ.id, "テスト");
  assert(hasConfirmedNoAllergies(qGuest.id), "r18-Q confirm_none path");
}