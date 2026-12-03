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
import { addGuestDietaryRestriction } from "../src/lib/repositories/guest-dietary";
import { createTimelineEntry } from "../src/lib/repositories/timeline";
import { buildConsolidatedSafetyLines } from "../src/lib/guests/safety-display";
import { isStaffAdmin } from "../src/lib/auth/staff-admin";
import { buildTodaysBrief } from "../src/lib/brief/today";
import { createGuest } from "../src/lib/repositories/guests";
import { createGuestMoment } from "../src/lib/repositories/moments";
import {
  addGuestAllergy,
  clearConfirmedNoAllergies,
  dismissAllergyMomentMigration,
  listGuestAllergies,
  listPendingAllergyMomentMigrations,
  hasConfirmedNoAllergies,
  countPendingAllergyMomentMigrations,
  migratedAllergyMomentIds,
  reopenAllergyMomentMigration,
  setConfirmedNoAllergies,
} from "../src/lib/repositories/guest-allergies";
import { draftPrepRules } from "../src/lib/profiling/prep-rules";
import { memoCaptureHints } from "../src/lib/dietary/registration-hint";
import { allergyRegistrationHint } from "../src/lib/allergies/registration-hint";
import { legacyMomentCoveredByStructuredAllergies } from "../src/lib/allergies/migration-dedupe";
import {
  allergenCodesImpliedByText,
  allergenPrefillCodesFromText,
  guessSeverityFromLegacyText,
} from "../src/lib/allergies/catalog";
import { needsAllergyCheckAtArrival } from "../src/lib/allergies/status";
import { generateCitedSuggestions } from "../src/lib/ai/cited-suggestions";
import { momentNeedsAllergyMigration } from "../src/lib/allergies/legacy-migration";
import { eq } from "drizzle-orm";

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
    allergenCode: "nyuu",
    severity: "symptoms",
    subjectWho: "本人",
    recordedBy: "テスト",
    source: "profile",
    linkedReservationId: unlinkResId,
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

  assert(
    guessSeverityFromLegacyText("そばアレルギー（重度・接触注意）") === "life",
    "r18-3 severity prefill severe",
  );
  const shellCodes = allergenPrefillCodesFromText("甲殻類アレルギー");
  assert(shellCodes.includes("ebi") && shellCodes.includes("kani"), "r18-3 shell prefill");

  const porkH = memoCaptureHints("豚肉は食べない");
  assert(Boolean(porkH.dietary) && !porkH.allergy, "r18-10 pork dietary hint");

  const migG = createGuest({ displayName: "MigPrep" });
  const legacy = createGuestMoment({
    guestId: migG.id,
    categoryId: "health_allergy",
    summary: "えびアレルギー（移行テスト）",
    createdBy: "テスト",
  });
  addGuestAllergy({
    guestId: migG.id,
    allergenCode: "ebi",
    severity: "symptoms",
    subjectWho: "本人",
    recordedBy: "テスト",
    source: "migration",
    sourceMomentId: legacy.id,
  });
  assert(migratedAllergyMomentIds(migG.id).has(legacy.id), "r18-9 migrated id");
  const migPrep = draftPrepRules(migG.id, resRelink.id);
  assert(
    !migPrep.some((p) => p.label.includes("えびアレルギー（移行テスト）")),
    "r18-9 no legacy prep after migrate",
  );

  const migBrief = createGuest({ displayName: "BriefMig" });
  createGuestMoment({
    guestId: migBrief.id,
    categoryId: "health_allergy",
    summary: "くるみアレルギー（未処理）",
    createdBy: "テスト",
  });
  assert(
    countPendingAllergyMomentMigrations(migBrief.id) === 1,
    "r18-11 migration count",
  );

  const noneG = createGuest({ displayName: "NoneRev" });
  setConfirmedNoAllergies(noneG.id, "テスト");
  clearConfirmedNoAllergies(noneG.id, "テスト");
  assert(!hasConfirmedNoAllergies(noneG.id), "r18-4 clear none reversible");

  dismissAllergyMomentMigration(mAvoid.id, "テスト");
  reopenAllergyMomentMigration(mAvoid.id);
  assert(
    listPendingAllergyMomentMigrations(migGuest.id).length === 1,
    "r18-4 dismiss undo reopen",
  );

  syncPrepChecklistRows(pilot.repeatGuestId, resRelink.id);
  const fujiItems = listPrepChecklistForReservation(resRelink.id);
  assert(
    fujiItems.some((p) => p.label.includes("卵")),
    "r18-1b fuji tamago persisted default seed",
  );

  const maeda = createGuest({
    displayName: "前田 学",
    contactEmail: "maeda@example.com",
    contactPhone: "090-7777-8888",
  });
  addGuestAllergy({
    guestId: maeda.id,
    allergenCode: "tamago",
    severity: "symptoms",
    subjectWho: "本人",
    recordedBy: "テスト",
    source: "profile",
  });
  addGuestDietaryRestriction({
    guestId: maeda.id,
    restrictionCode: "pork_ng",
    subjectWho: "本人",
    recordedBy: "テスト",
    source: "profile",
  });
  const extM = `REC-R18-MAEDA-${Date.now()}`;
  importCanonicalRows(
    [
      {
        external_reservation_id: extM,
        guest_name: "前田 学",
        check_in: today,
        check_out: addDays(today, 2),
        email: "maeda@example.com",
        phone: "090-7777-8888",
        guest_count: "1",
        room: "401",
        source: "直接",
        booked_at: "",
        notes: "",
      },
    ],
    "manual",
  );
  const resM = getReservationByExternalId(extM)!;
  verifyStaffLink(resM.id, maeda.id, "テスト");
  syncPrepChecklistRows(maeda.id, resM.id);
  const prepBefore = listPrepChecklistForReservation(resM.id);
  assert(
    prepBefore.some((p) => p.label.includes("卵")),
    "r18-R maeda tamago prep linked-before",
  );
  assert(
    prepBefore.some((p) => p.label.includes("制限")),
    "r18-R maeda dietary prep",
  );
  assert(
    buildConsolidatedSafetyLines(maeda.id).some((l) => l.includes("制限")),
    "r18-R dietary header line",
  );
  unlinkReservationFromGuest(resM.id, "支配人");
  const extM2 = `REC-R18-MAEDA2-${Date.now()}`;
  importCanonicalRows(
    [
      {
        external_reservation_id: extM2,
        guest_name: "前田 学",
        check_in: today,
        check_out: addDays(today, 2),
        email: "maeda@example.com",
        phone: "090-7777-8888",
        guest_count: "1",
        room: "402",
        source: "直接",
        booked_at: "",
        notes: "",
      },
    ],
    "manual",
  );
  const resM2 = getReservationByExternalId(extM2)!;
  verifyStaffLink(resM2.id, maeda.id, "テスト");
  syncPrepChecklistRows(maeda.id, resM2.id);
  const maedaPrepRelink = listPrepChecklistForReservation(resM2.id);
  assert(
    maedaPrepRelink.some((p) => p.label.includes("卵")),
    "r18-R maeda prep linked-after unlink-relink",
  );

  const sGuest = createGuest({ displayName: "ScopeS" });
  const mAvoidShell = createGuestMoment({
    guestId: sGuest.id,
    categoryId: "avoid_dislikes",
    summary: "甲殻類アレルギー",
    createdBy: "テスト",
  });
  assert(momentNeedsAllergyMigration(mAvoidShell), "r18-S avoid shellfish allergy");
  createGuestMoment({
    guestId: sGuest.id,
    categoryId: "food_drink",
    summary: "卵アレルギー",
    createdBy: "テスト",
  });
  assert(
    listPendingAllergyMomentMigrations(sGuest.id).length >= 2,
    "r18-S food+avoid pending",
  );
  createTimelineEntry({
    guestId: sGuest.id,
    body: "そば不可（タイムライン）",
    createdBy: "テスト",
  });
  assert(
    listPendingAllergyMomentMigrations(sGuest.id).some((p) =>
      p.summary.includes("そば不可"),
    ),
    "r18-S timeline pending",
  );

  const delGuest = createGuest({ displayName: "DelAdmin" });
  const unknownAllergy = addGuestAllergy({
    guestId: delGuest.id,
    allergenCode: "soba",
    severity: "unknown",
    subjectWho: "本人",
    recordedBy: "テスト",
    source: "profile",
  });
  let threw = false;
  try {
    const { softDeleteGuestAllergy } = await import(
      "../src/lib/repositories/guest-allergies"
    );
    softDeleteGuestAllergy(unknownAllergy.id, "一般担当");
  } catch {
    threw = true;
  }
  assert(threw, "r18-T delete unknown requires admin");

  const briefTotal = buildTodaysBrief(today);
  assert(
    briefTotal.allergyMigrationPendingTotal >= 1,
    "r18-U brief migration total",
  );

  const prevAdm = process.env.STAFF_ADMIN_NAMES;
  process.env.STAFF_ADMIN_NAMES = "店長 佐藤";
  assert(isStaffAdmin("店長 佐藤"), "r18-V admin name with space");
  assert(!isStaffAdmin("店長"), "r18-V space not split");
  process.env.STAFF_ADMIN_NAMES = prevAdm;

  const { legacyTextFullyCoveredByStructured } = await import(
    "../src/lib/allergies/legacy-requirements"
  );
  const wGuest = createGuest({ displayName: "LegacyW" });
  addGuestAllergy({
    guestId: wGuest.id,
    allergenCode: "ebi",
    severity: "symptoms",
    subjectWho: "本人",
    recordedBy: "テスト",
    source: "profile",
  });
  assert(
    !legacyTextFullyCoveredByStructured(
      listGuestAllergies(wGuest.id),
      "子どもは卵アレルギー、本人はえびアレルギー",
      null,
    ),
    "r18-W child egg partial not covered",
  );
  const nutGuest = createGuest({ displayName: "NutW" });
  addGuestAllergy({
    guestId: nutGuest.id,
    allergenCode: "kurumi",
    severity: "unknown",
    subjectWho: "本人",
    recordedBy: "テスト",
    source: "profile",
  });
  assert(
    !legacyTextFullyCoveredByStructured(
      listGuestAllergies(nutGuest.id),
      "落花生アレルギー",
      "本人",
    ),
    "r18-W kurumi not peanut",
  );
  const foodPending = createGuest({ displayName: "FoodPend" });
  createGuestMoment({
    guestId: foodPending.id,
    categoryId: "food_drink",
    summary: "卵アレルギー（代表者）",
    createdBy: "テスト",
  });
  assert(
    listPendingAllergyMomentMigrations(foodPending.id).length === 1,
    "r18-W food_drink pending",
  );

  const xGuest = createGuest({ displayName: "UnlinkX" });
  const xMom = createGuestMoment({
    guestId: xGuest.id,
    categoryId: "food_drink",
    summary: "そばアレルギー（重度・接触注意）",
    createdBy: "テスト",
  });
  const { setMomentUnlinkReview, listMomentsForGuest } = await import(
    "../src/lib/repositories/moments"
  );
  setMomentUnlinkReview(xMom.id, true);
  const xMomUnlink = listMomentsForGuest(xGuest.id).find((m) => m.id === xMom.id)!;
  const { discardRequiresAdmin, unlinkReviewLineForMoment } = await import(
    "../src/lib/moments/safety"
  );
  assert(discardRequiresAdmin(xMom), "r18-X unlink discard admin");
  assert(
    unlinkReviewLineForMoment(xMomUnlink) !== null,
    "r18-X unlink prep line",
  );

  const { duplicatePeerSafetyContentLine } = await import(
    "../src/lib/resolution/duplicate-guest-hints"
  );
  const yPeer = createGuest({
    displayName: "山田 太郎",
    contactEmail: "real1@inn.local",
    contactPhone: "090-1234-5678",
  });
  addGuestAllergy({
    guestId: yPeer.id,
    allergenCode: "tamago",
    severity: "life",
    subjectWho: "本人",
    recordedBy: "テスト",
    source: "profile",
  });
  const ySelf = createGuest({
    displayName: "山田 太郎",
    contactEmail: "real1@inn.local",
    contactPhone: "090-1234-5678",
  });
  assert(
    duplicatePeerSafetyContentLine(ySelf.id) !== null,
    "r18-Y content both real contacts",
  );
  const yEmailOnly = createGuest({
    displayName: "山田 太郎",
    contactEmail: "real1@inn.local",
    contactPhone: "090-0000-0000",
  });
  assert(
    duplicatePeerSafetyContentLine(yEmailOnly.id) === null,
    "r18-Y no content email-only",
  );
  const { scoreRepeatMatchCandidates } = await import(
    "../src/lib/recognition/match-score"
  );
  const extDmy = `REC-R18-DMY-${Date.now()}`;
  importCanonicalRows(
    [
      {
        external_reservation_id: extDmy,
        guest_name: "山田 太郎",
        check_in: today,
        check_out: addDays(today, 1),
        email: "nomail@hotel.example",
        phone: "090-0000-0000",
        guest_count: "1",
        room: "501",
        source: "直接",
        booked_at: "",
        notes: "",
      },
    ],
    "manual",
  );
  const resDmy = getReservationByExternalId(extDmy)!;
  assert(scoreRepeatMatchCandidates(resDmy, 3).length === 0, "r18-Y dummy score zero");

  const { validateAllergyCreateBody, AllergyValidationError } = await import(
    "../src/lib/allergies/validate-allergy-input"
  );
  try {
    validateAllergyCreateBody({ allergenCode: "not_real", severity: "life" });
    assert(false, "r18-Z bad code");
  } catch (e) {
    assert(e instanceof AllergyValidationError, "r18-Z bad code throws");
  }
  addGuestAllergy({
    guestId: wGuest.id,
    allergenCode: "soba",
    severity: "unknown",
    subjectWho: "本人",
    recordedBy: "テスト",
    source: "profile",
  });
  let dup = false;
  try {
    addGuestAllergy({
      guestId: wGuest.id,
      allergenCode: "soba",
      severity: "life",
      subjectWho: "本人",
      recordedBy: "テスト",
      source: "profile",
    });
  } catch (e) {
    dup = e instanceof Error && e.message === "duplicate_allergy";
  }
  assert(dup, "r18-Z duplicate allergy");

  const aaOther = createGuest({ displayName: "AaOther" });
  const aaMoment = createGuestMoment({
    guestId: aaOther.id,
    categoryId: "health_allergy",
    summary: "えびアレルギー",
    createdBy: "テスト",
  });
  let crossDismiss = false;
  try {
    dismissAllergyMomentMigration(aaMoment.id, "支配人", {
      guestId: wGuest.id,
    });
  } catch (e) {
    crossDismiss = e instanceof Error && e.message === "guest_mismatch";
  }
  assert(crossDismiss, "r18-AA cross-guest dismiss");

  const restoreRow = addGuestAllergy({
    guestId: wGuest.id,
    allergenCode: "kani",
    severity: "unknown",
    subjectWho: "不明",
    recordedBy: "テスト",
    source: "profile",
  });
  const { getDb } = await import("../src/db/client");
  const { guestAllergyAudit } = await import("../src/db/schema");
  const auditBefore = getDb()
    .select()
    .from(guestAllergyAudit)
    .where(eq(guestAllergyAudit.guestId, wGuest.id))
    .all().length;
  const { restoreGuestAllergy } = await import(
    "../src/lib/repositories/guest-allergies"
  );
  restoreGuestAllergy(restoreRow.id, "テスト", { guestId: wGuest.id });
  const auditAfter = getDb()
    .select()
    .from(guestAllergyAudit)
    .where(eq(guestAllergyAudit.guestId, wGuest.id))
    .all().length;
  assert(auditAfter === auditBefore, "r18-AA restore active no extra audit");
  const linesUnknown = buildConsolidatedSafetyLines(wGuest.id);
  assert(linesUnknown.some((l) => l.includes("不明")), "r18-Z subject 不明 display");

  const { softDeleteGuestDietary } = await import(
    "../src/lib/repositories/guest-dietary"
  );
  const dRow = addGuestDietaryRestriction({
    guestId: wGuest.id,
    restrictionCode: "pork_ng",
    subjectWho: "本人",
    recordedBy: "テスト",
    source: "profile",
  });
  softDeleteGuestDietary(dRow.id, "テスト", { guestId: wGuest.id });
  const { guestDietaryAudit } = await import("../src/db/schema");
  assert(
    getDb().select().from(guestDietaryAudit).all().some((a) => a.action === "remove"),
    "r18-AB dietary delete audit",
  );

  assert(Boolean(allergyRegistrationHint("えびNG")), "r18-AC note ebi hint");
  const resNote = getReservationByExternalId(ext)!;
  const notePrep = draftPrepRules(pilot.repeatGuestId, resNote.id, resNote);
  const resWithNote = { ...resNote, notes: "えびNG（当日）" };
  const notePrep2 = draftPrepRules(pilot.repeatGuestId, resNote.id, resWithNote);
  assert(
    notePrep2.some((p) => p.label.includes("要確認（記録の文章）")),
    "r18-AC res note migration prep",
  );
  void notePrep;

  const { validateCanonicalFields } = await import(
    "../src/lib/import/validate"
  );
  const badName = validateCanonicalFields({
    external_reservation_id: "X",
    guest_name: "ヿ",
    check_in: today,
    check_out: addDays(today, 1),
    email: "",
    phone: "",
    guest_count: "1",
    room: "1",
    source: "直接",
    booked_at: "",
    notes: "",
  });
  assert(!badName.ok, "r18-AC yo name 400");
}