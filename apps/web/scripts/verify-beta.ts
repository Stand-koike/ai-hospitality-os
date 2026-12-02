import { prepareIsolatedVerifyDb } from "./verify-isolated-db";

prepareIsolatedVerifyDb("beta");

import { closeDb } from "../src/db/client";
import { generateCitedSuggestions } from "../src/lib/ai/cited-suggestions";
import { MIN_MOMENTS_FOR_AI } from "../src/lib/ai/constants";
import { generateGuestAiSummary } from "../src/lib/ai/guest-summary";
import { buildTodaysBrief } from "../src/lib/brief/today";
import { refreshCompletedStays } from "../src/lib/brief/stay-status";
import { getFacilityToday } from "../src/lib/brief/timezone";
import { buildRepeatPrepBrief } from "../src/lib/profiling/repeat-prep";
import { importCanonicalRows } from "../src/lib/import/run-import";
import { validateCanonicalFields } from "../src/lib/import/validate";
import { resolveWithNewGuest } from "../src/lib/resolution/resolve";
import { verifyStaffLink } from "./lib/verify-link";
import { getReservationByExternalId } from "../src/lib/repositories/reservations";
import { createGuestMoment } from "../src/lib/repositories/moments";
import { upsertParty } from "../src/lib/repositories/party";

function assert(cond: boolean, msg: string) {
  if (!cond) throw new Error(msg);
}

function addDays(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

async function main() {
  process.env.AI_PROVIDER = "stub";
  delete process.env.OPENAI_API_KEY;

  const today = getFacilityToday();
  const pastIn = addDays(today, -60);
  const pastOut = addDays(today, -58);
  const ext1 = `BK-BETA1-${Date.now()}`;
  const raw1 = {
    external_reservation_id: ext1,
    guest_name: "リピート 太郎",
    check_in: pastIn,
    check_out: pastOut,
    email: `beta-${Date.now()}@example.com`,
    phone: "",
    guest_name_kana: "",
    guest_count: "2",
    room: "301",
    source: "verify",
    booked_at: "",
    notes: "",
  };
  const v1 = validateCanonicalFields(raw1);
  assert(v1.ok, v1.ok ? "" : v1.message);
  importCanonicalRows([raw1], "manual");
  const res1 = getReservationByExternalId(ext1);
  assert(!!res1, "res1");
  const { guestId } = resolveWithNewGuest(res1!.id);

  const categories = [
    "food_drink",
    "avoid_dislikes",
    "companions",
    "conversation_interests",
  ] as const;
  for (const cat of categories) {
    createGuestMoment({
      guestId,
      categoryId: cat,
      summary: `beta ${cat}`,
      relatedReservationId: res1!.id,
    });
  }

  refreshCompletedStays(today);
  upsertParty(res1!.id, guestId, {
    adultsCount: 2,
    childrenCount: 0,
    relationshipLabel: "夫婦",
    memberNames: null,
  });

  const ext2 = `BK-BETA2-${Date.now()}`;
  const raw2 = {
    ...raw1,
    external_reservation_id: ext2,
    check_in: today,
    check_out: addDays(today, 2),
  };
  importCanonicalRows([raw2], "manual");
  const res2 = getReservationByExternalId(ext2);
  assert(!!res2, "res2");
  verifyStaffLink(res2!.id, guestId);

  const prep = buildRepeatPrepBrief(guestId, res2!.id);
  assert(prep.eligible, "prep eligible");
  assert(
    prep.priorityMoments.some((m) => m.categoryId === "food_drink"),
    "food in prep",
  );
  assert(prep.lastCompletedCheckOut != null, "last checkout");
  assert(prep.pastParties.length >= 1, "past party");
  assert(prep.seasonLabel != null, "season");

  upsertParty(res2!.id, guestId, {
    adultsCount: 2,
    childrenCount: 1,
    relationshipLabel: "家族",
    memberNames: "太郎・花",
  });
  const prep2 = buildRepeatPrepBrief(guestId, res2!.id);
  assert(prep2.currentPartyRecorded, "current party");
  assert(prep2.partyGap === false, "no party gap");

  const brief = buildTodaysBrief(today);
  const row = brief.arrivals.find((a) => a.guestId === guestId);
  assert(!!row?.repeatPrepAvailable, "brief badge");

  const thin = await generateCitedSuggestions(guestId);
  assert(thin.momentCount >= MIN_MOMENTS_FOR_AI, "enough moments");
  assert(thin.eligible, "eligible ai");
  assert(thin.suggestions.length > 0, "suggestions");
  for (const s of thin.suggestions) {
    assert(s.citations.length >= 1, "citation per suggestion");
  }

  const thinGuestSummary = await generateGuestAiSummary(guestId);
  assert(!thinGuestSummary.thinFacts, "not thin when 4 moments");

  // Thin gate guest
  const ext3 = `BK-BETA3-${Date.now()}`;
  const raw3 = { ...raw1, external_reservation_id: ext3, email: `t-${Date.now()}@example.com` };
  importCanonicalRows([raw3], "manual");
  const res3 = getReservationByExternalId(ext3);
  const { guestId: newId } = resolveWithNewGuest(res3!.id);
  const thinOnly = await generateCitedSuggestions(newId);
  assert(!thinOnly.eligible, "thin ineligible");
  assert(thinOnly.suggestions.length === 0, "no suggestions thin");
  const legacyThin = await generateGuestAiSummary(newId);
  assert(legacyThin.thinFacts === true, "F10 thin");

  console.log("verify-beta: ok");
}

main();
closeDb();