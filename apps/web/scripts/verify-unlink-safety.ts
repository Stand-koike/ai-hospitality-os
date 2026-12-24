/**
 * Wave20 serious fixes:
 * - unlink keeps records on the reservation and hands them to the next linked guest
 * - avoidances registered during a wrong link do not stay on the wrong guest
 * - allergy confirmation can be reverted to unconfirmed
 * - clear negation texts are not registered / not shown as avoidances
 * - guest attention distinguishes "unconfirmed" from "no NG"
 * - timeline memos not tied to a stay are countable (readable via /timeline)
 */
import { prepareIsolatedVerifyDb } from "./verify-isolated-db";

prepareIsolatedVerifyDb("unlink-safety");
if (!process.env.AUTH_SESSION_SECRET) {
  process.env.AUTH_SESSION_SECRET = "verify-test-secret-key-32chars";
}
process.env.STAFF_ADMIN_NAMES = "verify-admin";

import { eq } from "drizzle-orm";
import { closeDb, getDb } from "../src/db/client";
import { guestFoodAvoidances } from "../src/db/schema";
import { importCanonicalRows } from "../src/lib/import/run-import";
import { getReservationByExternalId } from "../src/lib/repositories/reservations";
import { createGuest, getGuestById } from "../src/lib/repositories/guests";
import {
  addGuestAvoidance,
  buildAvoidSafetyLines,
  listGuestAvoidances,
  promoteGuestAvoidanceConfirmed,
  unconfirmGuestAvoidanceConfirmed,
} from "../src/lib/repositories/guest-avoid";
import { createGuestMoment } from "../src/lib/repositories/moments";
import { createTimelineEntry, listTimelineForGuest } from "../src/lib/repositories/timeline";
import { listMomentsForGuest } from "../src/lib/repositories/moments";
import { resolveWithNewGuest } from "../src/lib/resolution/resolve";
import { unlinkReservationFromGuest } from "../src/lib/resolution/unlink";
import { buildGuestAttention } from "../src/lib/guests/attention";
import { countUnassignedRecords } from "../src/lib/guests/stay-history";
import { DETACHED_GUEST_ID } from "../src/lib/guests/detached-guest";
import { guestAvoidAudit } from "../src/db/schema";
import { verifyStaffLink } from "./lib/verify-link";
import { newId } from "../src/lib/ids";
import { nowIso } from "../src/lib/time";

function assert(cond: unknown, msg: string) {
  if (!cond) throw new Error(msg);
}

function importReservation(ext: string, name: string, email: string) {
  importCanonicalRows(
    [
      {
        external_reservation_id: ext,
        guest_name: name,
        check_in: "2026-12-24",
        check_out: "2026-12-25",
        email,
        phone: "090-0000-1111",
        guest_name_kana: "",
        guest_count: "",
        room: "",
        source: "",
        booked_at: "",
        notes: "",
      },
    ],
    "manual",
  );
  const r = getReservationByExternalId(ext);
  assert(r, `reservation ${ext}`);
  return r!;
}

// --- 4. negation handling -------------------------------------------------
const negGuest = createGuest({ displayName: "否定 テスト" });
for (const text of ["アレルギーなし", "乳アレルギーはない", "なし", "えびアレルギーではない"]) {
  let rejected = false;
  try {
    addGuestAvoidance({
      guestId: negGuest.id,
      itemCode: "other",
      otherText: text,
      recordedBy: "verify",
    });
  } catch {
    rejected = true;
  }
  assert(rejected, `negation rejected: ${text}`);
}
const dislike = addGuestAvoidance({
  guestId: negGuest.id,
  itemCode: "other",
  otherText: "エビが苦手（アレルギーではない）",
  recordedBy: "verify",
});
assert(dislike.id, "dislike with allergy-denial qualifier is kept");
assert(
  buildAvoidSafetyLines(negGuest.id).some((l) => l.includes("エビが苦手")),
  "dislike line shown",
);
// A negation row inserted directly (legacy data) must not appear in safety display,
const legacyId = newId();
getDb()
  .insert(guestFoodAvoidances)
  .values({
    id: legacyId,
    guestId: negGuest.id,
    itemCode: "other",
    otherText: "アレルギーなし",
    subjectWho: "本人",
    allergyConfirmed: 0,
    relatedReservationId: null,
    recordedBy: "verify",
    recordedAt: nowIso(),
    deletedAt: null,
  })
  .run();
assert(
  !buildAvoidSafetyLines(negGuest.id).some((l) => l.includes("アレルギーなし")),
  "legacy negation not in safety lines",
);
assert(
  !buildGuestAttention(negGuest.id).food.some((f) => f.label === "アレルギーなし"),
  "legacy negation not in red box",
);
assert(
  listGuestAvoidances(negGuest.id).some((a) => a.id === legacyId),
  "negation row still visible on record list for cleanup",
);

// --- 3. promote / unconfirm ------------------------------------------------
const row3 = addGuestAvoidance({
  guestId: negGuest.id,
  itemCode: "ebi",
  recordedBy: "verify",
});
promoteGuestAvoidanceConfirmed(row3.id, "verify-staff", { guestId: negGuest.id });
assert(
  listGuestAvoidances(negGuest.id).find((a) => a.id === row3.id)?.allergyConfirmed === 1,
  "promoted",
);
unconfirmGuestAvoidanceConfirmed(row3.id, "verify-staff", { guestId: negGuest.id });
const audits3 = getDb()
  .select()
  .from(guestAvoidAudit)
  .where(eq(guestAvoidAudit.guestId, negGuest.id))
  .all();
assert(audits3.some((a) => a.action === "promote_confirmed"), "promote audited");
assert(audits3.some((a) => a.action === "unconfirm_confirmed"), "unconfirm audited");
assert(
  listGuestAvoidances(negGuest.id).find((a) => a.id === row3.id)?.allergyConfirmed === 0,
  "back to unconfirmed",
);

// --- 5. attention unconfirmed ----------------------------------------------
const freshGuest = createGuest({ displayName: "未確認 テスト" });
const freshAttention = buildGuestAttention(freshGuest.id);
assert(freshAttention.avoidUnconfirmed === true, "fresh guest is unconfirmed, not 'no NG'");
assert(freshAttention.hasAny === false, "fresh guest has no attention items");

// --- 1+2. unlink: records follow the reservation ---------------------------
// Guest X wrongly linked to reservation W (another person's stay).
const guestX = createGuest({ displayName: "誤リンク 先" });
// avoidance registered BEFORE the wrong link belongs to X and must stay
const beforeLink = addGuestAvoidance({
  guestId: guestX.id,
  itemCode: "ebi",
  recordedBy: "verify-staff",
});
getDb()
  .update(guestFoodAvoidances)
  .set({ recordedAt: "2020-01-01T00:00:00.000Z" })
  .where(eq(guestFoodAvoidances.id, beforeLink.id))
  .run();

const resW = importReservation(`UNLINK-W-${Date.now()}`, "健太 テスト", "kenta@example.com");
verifyStaffLink(resW.id, guestX.id, "verify-staff");

// records written during the wrong link
addGuestAvoidance({
  guestId: guestX.id,
  itemCode: "soba",
  allergyConfirmed: true,
  relatedReservationId: resW.id,
  recordedBy: "verify-staff",
});
addGuestAvoidance({
  guestId: guestX.id,
  itemCode: "kurumi",
  recordedBy: "verify-staff",
});
createGuestMoment({
  guestId: guestX.id,
  categoryId: "caution",
  summary: "カニアレルギー（健太さん）",
  createdBy: "verify-staff",
  relatedReservationId: resW.id,
});
createTimelineEntry({
  guestId: guestX.id,
  body: "えびアレルギーあり",
  createdBy: "verify-staff",
  relatedReservationId: resW.id,
});
assert(
  buildAvoidSafetyLines(guestX.id).some((l) => l.includes("そば")),
  "before unlink: X shows soba",
);

const unlinked = unlinkReservationFromGuest(resW.id, "verify-admin");
assert(unlinked.movedCounts.moments === 1, "one moment moved with reservation");
assert(unlinked.movedCounts.timelineEntries === 1, "one timeline memo moved with reservation");
assert(unlinked.movedCounts.avoidances === 2, "two avoidances moved with reservation");

// X keeps only its own pre-link avoidance; nothing of Kenta's stays or is hidden without a home
const xAvoid = listGuestAvoidances(guestX.id);
assert(xAvoid.length === 1 && xAvoid[0]?.itemCode === "ebi", "X keeps only pre-link ebi");
assert(
  !listMomentsForGuest(guestX.id).some((m) => m.summary.includes("カニ")),
  "caution moment no longer on X",
);
assert(listTimelineForGuest(guestX.id).length === 0, "timeline memo no longer on X");
const detachedAvoid = listGuestAvoidances(DETACHED_GUEST_ID);
assert(
  detachedAvoid.some((a) => a.itemCode === "soba" && a.allergyConfirmed === 1),
  "soba kept (not destroyed) on the reservation",
);

// link W to the correct guest Y (new guest) -> records become available there
const createdY = resolveWithNewGuest(resW.id, { decidedBy: "verify-staff" });
const guestY = getGuestById(createdY.guestId);
assert(guestY, "correct guest created");
const yAvoid = listGuestAvoidances(createdY.guestId);
assert(
  yAvoid.some((a) => a.itemCode === "soba" && a.allergyConfirmed === 1),
  "confirmed soba handed to correct guest",
);
assert(yAvoid.some((a) => a.itemCode === "kurumi"), "kurumi handed to correct guest");
assert(!yAvoid.some((a) => a.itemCode === "ebi"), "X's own ebi not handed over");
assert(
  listMomentsForGuest(createdY.guestId).some((m) => m.summary.includes("カニ")),
  "caution moment handed to correct guest",
);
assert(
  listTimelineForGuest(createdY.guestId).some((t) => t.body.includes("えびアレルギー")),
  "timeline memo handed to correct guest",
);
assert(
  buildAvoidSafetyLines(createdY.guestId).some((l) => l.includes("【安全・確認済】そば")),
  "correct guest safety line shows confirmed soba",
);
assert(
  listGuestAvoidances(DETACHED_GUEST_ID).filter((a) => a.relatedReservationId === resW.id)
    .length === 0,
  "nothing left detached for W after relink",
);

// duplicate merge on claim: confirmed detached row must not duplicate an existing row
const guestA = createGuest({ displayName: "重複 元" });
const resD = importReservation(`UNLINK-D-${Date.now()}`, "重複 テスト", "dup@example.com");
verifyStaffLink(resD.id, guestA.id, "verify-staff");
addGuestAvoidance({
  guestId: guestA.id,
  itemCode: "kurumi",
  allergyConfirmed: true,
  recordedBy: "verify-staff",
});
unlinkReservationFromGuest(resD.id, "verify-admin");
const guestB = createGuest({ displayName: "重複 先" });
addGuestAvoidance({
  guestId: guestB.id,
  itemCode: "kurumi",
  allergyConfirmed: false,
  recordedBy: "verify-staff",
});
verifyStaffLink(resD.id, guestB.id, "verify-staff");
const bKurumi = listGuestAvoidances(guestB.id).filter((a) => a.itemCode === "kurumi");
assert(bKurumi.length === 1, "claimed kurumi merged, not duplicated");
assert(bKurumi[0]?.allergyConfirmed === 1, "confirmed wins on merge");

// --- timeline memos without a stay are findable ----------------------------
const noResGuest = createGuest({ displayName: "予約なし テスト" });
createTimelineEntry({
  guestId: noResGuest.id,
  body: "予約なしのメモ",
  createdBy: "verify-staff",
});
assert(countUnassignedRecords(noResGuest.id) === 1, "memo without reservation is counted");
assert(countUnassignedRecords(createdY.guestId) === 0, "stay-linked memo is assigned");

console.log("verify-unlink-safety: ok");
closeDb();
