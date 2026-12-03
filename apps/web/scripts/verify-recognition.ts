/**
 * Simplified recognition checks — repeat match scoring only.
 */
import { prepareIsolatedVerifyDb } from "./verify-isolated-db";

prepareIsolatedVerifyDb("recognition-simple");

import { closeDb } from "../src/db/client";
import { getFacilityToday } from "../src/lib/brief/timezone";
import { createGuest } from "../src/lib/repositories/guests";
import { importCanonicalRows } from "../src/lib/import/run-import";
import { getReservationByExternalId } from "../src/lib/repositories/reservations";
import { scoreRepeatMatchCandidates } from "../src/lib/recognition/match-score";

function assert(cond: unknown, msg: string) {
  if (!cond) throw new Error(msg);
}

function addDays(iso: string, days: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

const today = getFacilityToday();
const guest = createGuest({
  displayName: "検証 太郎",
  contactEmail: "verify-taro@example.com",
  contactPhone: "090-1111-2222",
});
const ext = `REC-VERIFY-MATCH-${Date.now()}`;
importCanonicalRows(
  [
    {
      external_reservation_id: ext,
      guest_name: "検証 太郎",
      check_in: today,
      check_out: addDays(today, 1),
      email: "verify-taro@example.com",
      phone: "090-1111-2222",
    },
  ],
  "manual",
);
const res = getReservationByExternalId(ext);
assert(res, "reservation seeded");
const cands = scoreRepeatMatchCandidates(res!, 3);
const self = cands.find((c) => c.guestId === guest.id);
assert(self, "candidate includes linked guest");
assert(self && self.score > 0, "repeat score positive for matching guest");

const dummy = createGuest({
  displayName: "無関係 花子",
  contactEmail: "unrelated@example.com",
});
const cands2 = scoreRepeatMatchCandidates(res!, 3);
const dummyRow = cands2.find((c) => c.guestId === dummy.id);
assert(!dummyRow || dummyRow.score === 0, "unrelated guest score is zero");

const extDummy = `REC-VERIFY-DUMMY-${Date.now()}`;
importCanonicalRows(
  [
    {
      external_reservation_id: extDummy,
      guest_name: "検証 太郎",
      check_in: today,
      check_out: addDays(today, 1),
      email: "nomail@hotel.example",
      phone: "00000000000",
    },
  ],
  "manual",
);
const resDummy = getReservationByExternalId(extDummy);
assert(resDummy, "dummy-contact reservation seeded");
const candsDummy = scoreRepeatMatchCandidates(resDummy!, 5);
assert(candsDummy.length === 0, "dummy email+phone reservation yields score 0 list");

console.log("verify-recognition: ok");
closeDb();