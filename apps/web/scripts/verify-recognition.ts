/**
 * Phase A: repeat match + prep checklist.
 */
import { prepareIsolatedVerifyDb } from "./verify-isolated-db";
import { seedRecognitionPilot, scoreCase } from "./lib/seed-recognition-pilot";

prepareIsolatedVerifyDb("recognition");

import { closeDb } from "../src/db/client";
import { buildTodaysBrief } from "../src/lib/brief/today";
import { buildPrepChecklistForReservation } from "../src/lib/profiling/prep-checklist";
import { getRepeatMatchForReservation } from "../src/lib/repositories/repeat-match";
import {
  resolveToExistingGuest,
} from "../src/lib/resolution/resolve";
import { togglePrepChecklistItem } from "../src/lib/repositories/prep-checklist";

function assert(cond: boolean, msg: string) {
  if (!cond) throw new Error(msg);
}

function main() {
  const seed = seedRecognitionPilot();

  const marriedTop = scoreCase(seed.marriedRenameReservationId)[0];
  assert(marriedTop?.guestId != null, "married candidate");
  assert(
    marriedTop.reasons.includes("email_match"),
    "married email match",
  );

  const kanaTop = scoreCase(seed.kanaOtaReservationId)[0];
  assert(
    kanaTop?.guestId === seed.repeatGuestId,
    "kana OTA matches Fujiwara",
  );

  const phoneTop = scoreCase(seed.phoneChangedReservationId)[0];
  assert(phoneTop?.reasons.includes("email_match"), "phone changed still email");

  const sameTop = scoreCase(seed.sameNameFalseReservationId)[0];
  assert(sameTop?.reasons.includes("name_exact"), "same name gets candidate");
  assert(
    sameTop.score >= 50,
    "same name scores; staff must confirm (not auto)",
  );

  const match = getRepeatMatchForReservation(seed.kanaOtaReservationId);
  assert(!!match && match.status === "pending", "stored pending match");

  resolveToExistingGuest(seed.kanaOtaReservationId, seed.repeatGuestId, {
    decidedBy: "テスト",
    recognition: "confirmed_same",
  });
  const decided = getRepeatMatchForReservation(seed.kanaOtaReservationId);
  assert(decided?.status === "confirmed_same", "recorded same");

  const checklist = buildPrepChecklistForReservation(
    seed.repeatGuestId,
    seed.kanaOtaReservationId,
  );
  assert(checklist.length >= 2, "prep checklist from moments");
  assert(
    checklist.every((c) => c.sourceMomentId && c.sourceExcerpt),
    "evidence gated",
  );

  togglePrepChecklistItem(checklist[0].id, "テスト", true);
  const brief = buildTodaysBrief(seed.today);
  assert(brief.recognitionMetrics.repeatTotal >= 1, "brief metrics");
  assert(brief.pendingRepeatMatches.length >= 1, "pending on brief");

  console.log("verify-recognition: ok");
}

main();
closeDb();