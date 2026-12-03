import { prepareIsolatedVerifyDb } from "./verify-isolated-db";

prepareIsolatedVerifyDb("gamma1");

import { closeDb } from "../src/db/client";
import { buildProfileGaps } from "../src/lib/guests/profile-gaps";
import { buildRepeatPrepBrief } from "../src/lib/profiling/repeat-prep";
import { formatFacilityDateTime } from "../src/lib/time/format-facility";
import { getFacilityToday } from "../src/lib/brief/timezone";
import { importCanonicalRows } from "../src/lib/import/run-import";
import { validateCanonicalFields } from "../src/lib/import/validate";
import { resolveWithNewGuest } from "../src/lib/resolution/resolve";
import { verifyStaffLink } from "./lib/verify-link";
import { getReservationByExternalId } from "../src/lib/repositories/reservations";
import { latestMomentsByCategory } from "../src/lib/repositories/moments";
import { upsertParty } from "../src/lib/repositories/party";
import { syncCompanionMomentFromParty } from "../src/lib/profiling/party-companion-moment";
import { nowIso } from "../src/lib/time";

function assert(cond: boolean, msg: string) {
  if (!cond) throw new Error(msg);
}

function addDays(iso: string, days: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

function main() {
  const today = getFacilityToday();
  const ext1 = `BK-G1-${Date.now()}`;
  const email = `g1-${Date.now()}@example.com`;
  const raw1 = {
    external_reservation_id: ext1,
    guest_name: "ギャップ 次郎",
    check_in: addDays(today, -30),
    check_out: addDays(today, -28),
    email,
    phone: "",
    guest_name_kana: "",
    guest_count: "2",
    room: "101",
    source: "",
    booked_at: "",
    notes: "",
  };
  assert(validateCanonicalFields(raw1).ok, "v1");
  importCanonicalRows([raw1], "manual");
  const res1 = getReservationByExternalId(ext1)!;
  const { guestId } = resolveWithNewGuest(res1.id);

  let gaps = buildProfileGaps(guestId);
  assert(gaps.gaps.some((g) => g.categoryId === "companions"), "companions gap");

  syncCompanionMomentFromParty(guestId, res1.id, {
    adultsCount: 2,
    childrenCount: 1,
    relationshipLabel: "家族",
    memberNames: "次郎",
  });
  gaps = buildProfileGaps(guestId);
  assert(!gaps.gaps.some((g) => g.categoryId === "companions"), "companions filled");
  assert(latestMomentsByCategory(guestId).has("companions"), "companions moment");

  const ext2 = `BK-G1B-${Date.now()}`;
  importCanonicalRows(
    [
      {
        ...raw1,
        external_reservation_id: ext2,
        check_in: today,
        check_out: addDays(today, 2),
      },
    ],
    "manual",
  );
  const res2 = getReservationByExternalId(ext2)!;
  verifyStaffLink(res2.id, guestId);

  const prep = buildRepeatPrepBrief(guestId, res2.id);
  assert(prep.lastCompletedCheckIn === addDays(today, -30), "last ci from res");
  assert(prep.lastVisitSource === "past_reservation", "past_reservation source");

  const iso = nowIso();
  const formatted = formatFacilityDateTime(iso);
  assert(formatted.includes("年") || formatted.includes("-"), "tz format");

  upsertParty(res2.id, guestId, { adultsCount: 2, childrenCount: 0 });
  console.log("verify-gamma1: ok");
}

main();
closeDb();