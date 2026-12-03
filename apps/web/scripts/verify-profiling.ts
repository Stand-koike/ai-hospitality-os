import { prepareIsolatedVerifyDb } from "./verify-isolated-db";

prepareIsolatedVerifyDb("profiling");

import { closeDb } from "../src/db/client";
import { buildTodaysBrief } from "../src/lib/brief/today";
import { getFacilityToday } from "../src/lib/brief/timezone";
import { buildProfileGaps } from "../src/lib/guests/profile-gaps";
import { buildGuestSummary } from "../src/lib/guests/summary";
import { markCheckInComplete } from "../src/lib/profiling/check-in-complete";
import { importCanonicalRows } from "../src/lib/import/run-import";
import { validateCanonicalFields } from "../src/lib/import/validate";
import { resolveWithNewGuest } from "../src/lib/resolution/resolve";
import { verifyStaffLink } from "./lib/verify-link";
import { getReservationByExternalId } from "../src/lib/repositories/reservations";
import {
  createGuestMoment,
  listMomentsForGuest,
} from "../src/lib/repositories/moments";
import {
  getCapturePromptForReservation,
  listPendingPromptsForGuest,
} from "../src/lib/repositories/capture-prompts";
import { listMergedTimelineForGuest } from "../src/lib/timeline/merged";
import { refreshCompletedStays } from "../src/lib/brief/stay-status";

function assert(cond: boolean, msg: string) {
  if (!cond) throw new Error(msg);
}

function addDays(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

function main() {
  const t0 = performance.now();
  const today = getFacilityToday();
  const ext = `BK-PROF-${Date.now()}`;
  const raw = {
    external_reservation_id: ext,
    guest_name: "プロフィール 花子",
    check_in: today,
    check_out: addDays(today, 2),
    email: `profiling-${Date.now()}@example.com`,
    phone: "",
    guest_name_kana: "",
    guest_count: "2",
    room: "101",
    source: "verify",
    booked_at: "",
    notes: "",
  };
  const v = validateCanonicalFields(raw);
  assert(v.ok, v.ok ? "" : v.message);
  importCanonicalRows([raw], "manual");
  const reservation = getReservationByExternalId(ext);
  assert(!!reservation, "reservation");
  const { guestId } = resolveWithNewGuest(reservation!.id);
  assert(!!guestId, "guestId");

  const gaps0 = buildProfileGaps(guestId);
  assert(gaps0.isNewGuest, "new guest");
  assert(gaps0.profileGapCount === 8, `gap count ${gaps0.profileGapCount}`);

  const categories = [
    "food_drink",
    "room_bedding",
    "conversation_interests",
  ] as const;

  for (const cat of categories) {
    createGuestMoment({
      guestId,
      categoryId: cat,
      summary: `verify ${cat}`,
      presetKey: "test",
      relatedReservationId: reservation!.id,
    });
  }

  const elapsed = performance.now() - t0;
  assert(elapsed < 30_000, `3 moments too slow: ${elapsed}ms`);

  const gaps1 = buildProfileGaps(guestId);
  assert(gaps1.profileGapCount === 5, `gaps after record ${gaps1.profileGapCount}`);

  createGuestMoment({
    guestId,
    categoryId: "food_drink",
    summary: "verify food updated",
    relatedReservationId: reservation!.id,
  });
  const foodMoments = listMomentsForGuest(guestId).filter(
    (m) => m.categoryId === "food_drink",
  );
  assert(foodMoments.length >= 2, "two food moments");

  const merged = listMergedTimelineForGuest(guestId);
  const momentRows = merged.filter((e) => e.kind === "guest_moment");
  assert(momentRows.length >= 4, "merged moments");

  const checkIn = markCheckInComplete(reservation!.id);
  assert(checkIn.ok, "check-in");
  const prompt = getCapturePromptForReservation(
    guestId,
    reservation!.id,
    "after_check_in",
    today,
  );
  assert(prompt?.status === "pending", "prompt pending");

  const pending = listPendingPromptsForGuest(guestId, today);
  assert(pending.length >= 1, "pending list");

  const brief = buildTodaysBrief(today);
  const row = brief.arrivals.find((a) => a.guestId === guestId);
  assert(!!row, "brief row");
  assert(row!.profileGapCount === gaps1.profileGapCount, "brief gap count");

  // Veteran: second stay with completed first
  refreshCompletedStays(today);
  const ext2 = `BK-PROF2-${Date.now()}`;
  const raw2 = {
    ...raw,
    external_reservation_id: ext2,
    check_in: addDays(today, 30),
    check_out: addDays(today, 32),
    email: raw.email,
  };
  importCanonicalRows([raw2], "manual");
  const res2 = getReservationByExternalId(ext2);
  assert(!!res2, "res2");
  verifyStaffLink(res2!.id, guestId);

  const veteranSummary = buildGuestSummary(guestId, addDays(today, 30));
  assert(!!veteranSummary, "veteran summary");
  const vetMoments = listMomentsForGuest(guestId);
  assert(vetMoments.length >= 4, "veteran sees moments");
  const vetMerged = listMergedTimelineForGuest(guestId);
  assert(
    vetMerged.some(
      (e) => e.kind === "guest_moment" && e.summary.includes("food"),
    ),
    "veteran timeline has food moment",
  );

  console.log(
    JSON.stringify({
      ok: true,
      guestId,
      momentCount: vetMoments.length,
      threeFactsMs: Math.round(elapsed),
    }),
  );
  console.log("verify-profiling: ok");
}

main();
closeDb();