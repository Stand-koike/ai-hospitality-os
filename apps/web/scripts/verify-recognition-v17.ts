/**
 * Round 17 — structured allergy safety (replaces phrasing-based verify cases).
 */
import { prepareIsolatedVerifyDb } from "./verify-isolated-db";
import { createGuest } from "../src/lib/repositories/guests";
import { createGuestMoment, listMomentsForGuest } from "../src/lib/repositories/moments";
import {
  addGuestAllergy,
  listGuestAllergies,
  listPendingAllergyMomentMigrations,
  setConfirmedNoAllergies,
  softDeleteGuestAllergy,
  hasConfirmedNoAllergies,
  dismissAllergyMomentMigration,
  setAllergyUnlinkReview,
} from "../src/lib/repositories/guest-allergies";
import { draftPrepRules } from "../src/lib/profiling/prep-rules";
import { buildConsolidatedSafetyLines } from "../src/lib/guests/safety-display";
import { isSafetyMoment, saveHintForText } from "../src/lib/moments/safety";
import { allergyRegistrationHint } from "../src/lib/allergies/registration-hint";
import { importCanonicalRows } from "../src/lib/import/run-import";
import { getReservationByExternalId } from "../src/lib/repositories/reservations";
import { verifyStaffLink } from "./lib/verify-link";
import { getFacilityToday } from "../src/lib/brief/timezone";
import { seedRecognitionPilot } from "./lib/seed-recognition-pilot";
import { parseStaffAdminNames } from "../src/lib/auth/staff-admin";
import { listSafetyMoments } from "../src/lib/repositories/moments";
import { generateCitedSuggestions } from "../src/lib/ai/cited-suggestions";

function assert(cond: boolean, msg: string) {
  if (!cond) throw new Error(msg);
}

function addDays(iso: string, d: number) {
  const [y, m, day] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, day + d)).toISOString().slice(0, 10);
}

export async function runRound17StructuredVerify() {
  prepareIsolatedVerifyDb("recognition-v17");
  if (!process.env.AUTH_SESSION_SECRET) {
    process.env.AUTH_SESSION_SECRET = "verify-test-secret-key-32chars";
  }
  const today = getFacilityToday();

  const textGuest = createGuest({ displayName: "TextOnly" });
  createGuestMoment({
    guestId: textGuest.id,
    categoryId: "health_allergy",
    summary: "そばアレルギー（重度）",
    createdBy: "テスト",
  });
  assert(listSafetyMoments(textGuest.id).length === 0, "r17 text not structured safety");
  createGuestMoment({
    guestId: textGuest.id,
    categoryId: "avoid_dislikes",
    summary: "えびは苦手",
    createdBy: "テスト",
  });
  const avoidM = listMomentsForGuest(textGuest.id).find(
    (m) => m.categoryId === "avoid_dislikes",
  )!;
  assert(!isSafetyMoment(avoidM), "r17 avoid not safety");
  const textPending = listPendingAllergyMomentMigrations(textGuest.id);
  assert(textPending.length === 1, "r17 migration pending");
  assert(
    textPending[0].summary.includes("そば"),
    "r17 migration pending health only",
  );
  assert(
    !textPending.some((p) => p.summary.includes("えびは苦手")),
    "r17 avoid dislike not migration",
  );

  const hint = allergyRegistrationHint("そばが食べられない");
  assert(Boolean(hint?.message.includes("チェック")), "r17 hint message");
  assert(saveHintForText("アレルギーは特にない") === null, "r17 negation no hint");
  const ext1 = `REC-R17-${Date.now()}`;
  importCanonicalRows(
    [
      {
        external_reservation_id: ext1,
        guest_name: "TextOnly",
        check_in: today,
        check_out: addDays(today, 1),
        email: "text@example.com",
        phone: "090-1000-1001",
        guest_count: "1",
        room: "101",
        source: "直接",
        booked_at: "",
        notes: "",
      },
    ],
    "manual",
  );
  const res1 = getReservationByExternalId(ext1)!;
  verifyStaffLink(res1.id, textGuest.id, "テスト");
  const prepText = draftPrepRules(textGuest.id, res1.id);
  assert(
    prepText.some((p) => p.label.includes("記録の文章")),
    "r17 migration prep row",
  );
  assert(!prepText.some((p) => p.label.includes("苦手・要確認")), "r17 hint no prep tier");

  const structGuest = createGuest({ displayName: "Struct" });
  const row = addGuestAllergy({
    guestId: structGuest.id,
    allergenCode: "kani",
    severity: "life",
    subjectWho: "本人",
    recordedBy: "テスト",
    source: "profile",
  });
  assert(listGuestAllergies(structGuest.id).length === 1, "r17 add allergy");
  const lines = buildConsolidatedSafetyLines(structGuest.id);
  assert(
    lines.some((l) => l.includes("かに") && l.includes("命に関わる")),
    "r17 header line",
  );

  process.env.STAFF_ADMIN_NAMES = "支配人";
  assert(parseStaffAdminNames().length === 1, "r17 admin parse");
  let denied = false;
  try {
    softDeleteGuestAllergy(row.id, "一般スタッフ");
  } catch (e) {
    denied = e instanceof Error && e.message === "admin_required";
  }
  assert(denied, "r17 life delete needs admin");
  softDeleteGuestAllergy(row.id, "支配人");

  const struct2 = createGuest({ displayName: "Struct2" });
  const egg = addGuestAllergy({
    guestId: struct2.id,
    allergenCode: "tamago",
    severity: "symptoms",
    subjectWho: "本人",
    recordedBy: "テスト",
    source: "profile",
  });
  let deniedSymptom = false;
  try {
    softDeleteGuestAllergy(egg.id, "一般スタッフ");
  } catch (e) {
    deniedSymptom = e instanceof Error && e.message === "admin_required";
  }
  assert(deniedSymptom, "r17 symptom delete needs admin");
  softDeleteGuestAllergy(egg.id, "支配人");
  assert(listGuestAllergies(struct2.id).length === 0, "r17 symptom delete admin");

  const noneGuest = createGuest({ displayName: "NoneOk2" });
  setConfirmedNoAllergies(noneGuest.id, "テスト");
  assert(hasConfirmedNoAllergies(noneGuest.id), "r17 none confirmed");
  addGuestAllergy({
    guestId: noneGuest.id,
    allergenCode: "soba",
    severity: "unknown",
    recordedBy: "テスト",
    source: "profile",
  });
  assert(!hasConfirmedNoAllergies(noneGuest.id), "r17 none cleared on add");

  const pilot = seedRecognitionPilot();
  assert(listGuestAllergies(pilot.repeatGuestId).length >= 2, "r17 pilot fuji structured");
  assert(
    listPendingAllergyMomentMigrations(pilot.repeatGuestId).length >= 1,
    "r17 pilot legacy demo",
  );
  const extF = `REC-R17-FUJI-${Date.now()}`;
  importCanonicalRows(
    [
      {
        external_reservation_id: extF,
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
  const resF = getReservationByExternalId(extF)!;
  verifyStaffLink(resF.id, pilot.repeatGuestId, "テスト");
  const fujiPrep = draftPrepRules(pilot.repeatGuestId, resF.id);
  const idxSafe = fujiPrep.findIndex((p) => p.label.startsWith("【安全】"));
  const idxMigr = fujiPrep.findIndex((p) => p.label.includes("記録の文章"));
  assert(idxSafe >= 0 && (idxMigr < 0 || idxSafe < idxMigr), "r17 prep order safe before migration");

  const unlGuest = createGuest({ displayName: "UnlStruct" });
  const unl = addGuestAllergy({
    guestId: unlGuest.id,
    allergenCode: "soba",
    severity: "life",
    subjectWho: "本人",
    recordedBy: "テスト",
    source: "profile",
  });
  setAllergyUnlinkReview(unl.id, true);
  const unlLines = buildConsolidatedSafetyLines(unlGuest.id);
  assert(
    unlLines.some((l) => l.includes("紐付け解除後")),
    "r17 unlink structured line",
  );

  const aiGuest = createGuest({ displayName: "AiR17" });
  createGuestMoment({
    guestId: aiGuest.id,
    categoryId: "avoid_dislikes",
    summary: "卵アレルギーなし",
    createdBy: "テスト",
  });
  addGuestAllergy({
    guestId: aiGuest.id,
    allergenCode: "soba",
    severity: "symptoms",
    subjectWho: "本人",
    recordedBy: "テスト",
    source: "profile",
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
    !ai.suggestions.some((s) => s.text.includes("卵アレルギーなし")),
    "r17 ai no negation cite",
  );
  assert(
    ai.suggestions.some((s) => s.text.includes("そば") || s.citations.length > 0),
    "r17 ai has content",
  );

  dismissAllergyMomentMigration(
    listPendingAllergyMomentMigrations(textGuest.id)[0]!.momentId,
    "テスト",
  );
  assert(listPendingAllergyMomentMigrations(textGuest.id).length === 0, "r17 dismiss migration");

  const { commonAllergenDefs } = await import("../src/lib/allergies/catalog");
  const commonLabels = commonAllergenDefs().map((d) => d.code);
  assert(commonLabels.includes("ika"), "r17-gm-H ika common");
  assert(commonLabels.includes("kaki") && commonLabels.includes("hotate"), "r17-gm-H shellfish common");

  const { addGuestDietaryRestriction } = await import(
    "../src/lib/repositories/guest-dietary"
  );
  const { buildDietaryPrepLabel } = await import("../src/lib/dietary/catalog");
  const dietGuest = createGuest({ displayName: "DietR17" });
  addGuestDietaryRestriction({
    guestId: dietGuest.id,
    restrictionCode: "pork_ng",
    subjectWho: "本人",
    recordedBy: "テスト",
    source: "profile",
  });
  const extD = `REC-R17-DIET-${Date.now()}`;
  importCanonicalRows(
    [
      {
        external_reservation_id: extD,
        guest_name: "DietR17",
        check_in: today,
        check_out: addDays(today, 1),
        email: "diet@example.com",
        phone: "090-7000-8000",
        guest_count: "1",
        room: "115",
        source: "直接",
        booked_at: "",
        notes: "",
      },
    ],
    "manual",
  );
  const resD = getReservationByExternalId(extD)!;
  verifyStaffLink(resD.id, dietGuest.id, "テスト");
  const dietPrep = draftPrepRules(dietGuest.id, resD.id);
  const idxSafeD = dietPrep.findIndex((p) => p.label.includes("【安全】"));
  const idxLimit = dietPrep.findIndex((p) => p.label.startsWith("制限:"));
  assert(idxLimit >= 0, "r17-gm-I dietary prep row");
  assert(
    idxSafeD < 0 || idxSafeD < idxLimit,
    "r17-gm-I dietary after safety",
  );
  assert(
    dietPrep.some((p) => p.label === buildDietaryPrepLabel("pork_ng", "本人")),
    "r17-gm-I dietary label",
  );

  const { memoCaptureHints } = await import("../src/lib/dietary/registration-hint");
  const memH = memoCaptureHints("帆立は不可です");
  assert(memH.allergy?.guessedCode === "hotate", "r17-gm-J memo allergen hint");
  const memPork = memoCaptureHints("豚肉NGの方");
  assert(memPork.dietary?.guessedCode === "pork_ng", "r17-gm-J dietary hint");

  const dupGuest = createGuest({ displayName: "DupEgg" });
  addGuestAllergy({
    guestId: dupGuest.id,
    allergenCode: "tamago",
    severity: "symptoms",
    subjectWho: "本人",
    recordedBy: "テスト",
    source: "profile",
  });
  createGuestMoment({
    guestId: dupGuest.id,
    categoryId: "health_allergy",
    summary: "卵アレルギー",
    createdBy: "テスト",
    subjectWho: "本人",
  });
  assert(
    listPendingAllergyMomentMigrations(dupGuest.id).length === 0,
    "r17-gm-K dup text hidden when structured egg",
  );

  const mixedGuest = createGuest({ displayName: "MixedLegacy" });
  createGuestMoment({
    guestId: mixedGuest.id,
    categoryId: "avoid_dislikes",
    summary: "子どもは卵アレルギー、本人はなし",
    createdBy: "テスト",
  });
  assert(
    listPendingAllergyMomentMigrations(mixedGuest.id).length === 1,
    "r17-gm-E mixed sentence migration",
  );

  const { scoreRepeatMatchCandidates } = await import(
    "../src/lib/recognition/match-score"
  );
  const { createGuest: mk } = await import("../src/lib/repositories/guests");
  const dummyA = mk({
    displayName: "同名 ダミーA",
    contactEmail: "none@xxx.com",
    contactPhone: "090-0000-0000",
  });
  const dummyB = mk({
    displayName: "同名 ダミーB",
    contactEmail: "none@xxx.com",
    contactPhone: "090-0000-0000",
  });
  const extDm = `REC-R17-DMY-${Date.now()}`;
  importCanonicalRows(
    [
      {
        external_reservation_id: extDm,
        guest_name: "同名 ダミーB",
        check_in: today,
        check_out: addDays(today, 1),
        email: "none@xxx.com",
        phone: "090-0000-0000",
        guest_count: "1",
        room: "120",
        source: "直接",
        booked_at: "",
        notes: "",
      },
    ],
    "manual",
  );
  const resDm = getReservationByExternalId(extDm)!;
  const topDm = scoreRepeatMatchCandidates(resDm, 3)[0];
  assert(
    !topDm || topDm.score < 200 || !topDm.reasons.includes("email_match"),
    "r17-gm-A no dummy email match score",
  );
  void dummyA;

  const { isPlaceholderPhone, isPlaceholderEmail } = await import(
    "../src/lib/resolution/contact-placeholders"
  );
  assert(!isPlaceholderPhone("0123-45-6789"), "r17-gm-C hokkaido phone ok");
  assert(!isPlaceholderEmail("test@realdomain.co.jp"), "r17-gm-C test real domain");

  const { isSubstantivePersonName } = await import(
    "../src/lib/resolution/person-name"
  );
  assert(!isSubstantivePersonName("ヽ"), "r17-gm-D mark name reject");
  assert(!isSubstantivePersonName("ㄱ"), "r17-gm-D jamo reject");

  const foodDup = createGuest({ displayName: "FoodNoReflect" });
  createGuestMoment({
    guestId: foodDup.id,
    categoryId: "food_drink",
    summary: "そばアレルギーはないが好き",
    createdBy: "テスト",
  });
  const extFood = `REC-R17-FOOD-${Date.now()}`;
  importCanonicalRows(
    [
      {
        external_reservation_id: extFood,
        guest_name: "FoodNoReflect",
        check_in: today,
        check_out: addDays(today, 1),
        email: "food@example.com",
        phone: "090-8000-9000",
        guest_count: "1",
        room: "121",
        source: "直接",
        booked_at: "",
        notes: "",
      },
    ],
    "manual",
  );
  const resFood = getReservationByExternalId(extFood)!;
  verifyStaffLink(resFood.id, foodDup.id, "テスト");
  const foodPrep = draftPrepRules(foodDup.id, resFood.id);
  assert(
    !foodPrep.some((p) => p.label.includes("反映する") && p.label.includes("そば")),
    "r17-gm-F no food reflect for allergy text",
  );
}