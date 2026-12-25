/**
 * Wave21 fixes:
 * - 「特になし」等の否定文を登録しない／既存の否定文を安全表示に出さない
 * - カテゴリを問わずアレルギーの語がある記録を赤枠（食べられない・避けたいもの）に出す
 *   （時系列メモは対象外、否定文は出さない、確認済みにはしない、元カテゴリを残す）
 * - 重なった予約の片方を解除しても、もう片方に明示紐付けした記録は動かない
 * - 記録画面で扱う予約は明示指定を優先する
 */
import { prepareIsolatedVerifyDb } from "./verify-isolated-db";

prepareIsolatedVerifyDb("w21");
if (!process.env.AUTH_SESSION_SECRET) {
  process.env.AUTH_SESSION_SECRET = "verify-test-secret-key-32chars";
}
process.env.STAFF_ADMIN_NAMES = "verify-admin";

import { closeDb, getDb } from "../src/db/client";
import { guestFoodAvoidances } from "../src/db/schema";
import { importCanonicalRows } from "../src/lib/import/run-import";
import { getReservationByExternalId } from "../src/lib/repositories/reservations";
import { createGuest } from "../src/lib/repositories/guests";
import {
  addGuestAvoidance,
  buildAvoidSafetyLines,
  listGuestAvoidances,
} from "../src/lib/repositories/guest-avoid";
import {
  createGuestMoment,
  listMomentsForGuest,
} from "../src/lib/repositories/moments";
import { createTimelineEntry, listTimelineForGuest } from "../src/lib/repositories/timeline";
import { validateAvoidOtherText } from "../src/lib/avoid/validate-input";
import { buildGuestAttention } from "../src/lib/guests/attention";
import { buildGuestKnowledge } from "../src/lib/guests/knowledge";
import { safetyHighlightLines } from "../src/lib/guests/safety-highlights";
import { resolveRecordReservation } from "../src/lib/guests/summary";
import { DETACHED_GUEST_ID } from "../src/lib/guests/detached-guest";
import { unlinkReservationFromGuest } from "../src/lib/resolution/unlink";
import { resolveWithNewGuest } from "../src/lib/resolution/resolve";
import { verifyStaffLink } from "./lib/verify-link";
import { newId } from "../src/lib/ids";
import { nowIso } from "../src/lib/time";

function assert(cond: unknown, msg: string) {
  if (!cond) throw new Error(msg);
}

function importReservation(
  ext: string,
  name: string,
  email: string,
  checkIn = "2026-12-24",
  checkOut = "2026-12-25",
) {
  importCanonicalRows(
    [
      {
        external_reservation_id: ext,
        guest_name: name,
        check_in: checkIn,
        check_out: checkOut,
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

// --- 1. negation texts ------------------------------------------------------
for (const text of [
  "特になし",
  "特にありません",
  "特にない",
  "問題なし",
  "問題ありません",
  "何もなし",
]) {
  assert(!validateAvoidOtherText(text).ok, `negation rejected: ${text}`);
  const g = createGuest({ displayName: `否定 ${text}` });
  let rejected = false;
  try {
    addGuestAvoidance({
      guestId: g.id,
      itemCode: "other",
      otherText: text,
      recordedBy: "verify",
    });
  } catch {
    rejected = true;
  }
  assert(rejected, `addGuestAvoidance rejects: ${text}`);
}
// 本当の避けたいもの・注意を含む文は拒否しない
for (const text of [
  "えび",
  "マンゴー",
  "そばアレルギーはないが念のため確認",
  "エビが苦手（アレルギーではない）",
]) {
  assert(validateAvoidOtherText(text).ok, `kept: ${text}`);
}

// 既存（直接投入）の否定文は安全表示に出ないが、記録一覧には残る（管理者掃除用）
const legacyGuest = createGuest({ displayName: "既存否定 テスト" });
const legacyId = newId();
getDb()
  .insert(guestFoodAvoidances)
  .values({
    id: legacyId,
    guestId: legacyGuest.id,
    itemCode: "other",
    otherText: "特になし",
    subjectWho: "本人",
    allergyConfirmed: 0,
    relatedReservationId: null,
    recordedBy: "verify",
    recordedAt: nowIso(),
    deletedAt: null,
  })
  .run();
assert(
  !buildAvoidSafetyLines(legacyGuest.id).some((l) => l.includes("特になし")),
  "legacy negation not in safety lines",
);
assert(
  !safetyHighlightLines(legacyGuest.id).some((l) => l.includes("特になし")),
  "legacy negation not in highlight lines",
);
assert(
  !buildGuestAttention(legacyGuest.id).food.some((f) => f.label === "特になし"),
  "legacy negation not in red box",
);
assert(
  buildGuestAttention(legacyGuest.id).avoidUnconfirmed,
  "negation-only guest stays unconfirmed",
);
assert(
  listGuestAvoidances(legacyGuest.id).some((a) => a.id === legacyId),
  "legacy negation row remains on record list",
);

// --- 4. allergy mentions in any category ------------------------------------
const allergyGuest = createGuest({ displayName: "カテゴリ横断 テスト" });
createGuestMoment({
  guestId: allergyGuest.id,
  categoryId: "other",
  summary: "くるみアレルギーあり",
  createdBy: "verify",
});
createGuestMoment({
  guestId: allergyGuest.id,
  categoryId: "favorite",
  summary: "ナッツアレルギー",
  createdBy: "verify",
});
createGuestMoment({
  guestId: allergyGuest.id,
  categoryId: "other",
  summary: "くるみアレルギーはない",
  createdBy: "verify",
});
createGuestMoment({
  guestId: allergyGuest.id,
  categoryId: "memory",
  summary: "海が好き",
  createdBy: "verify",
});
createTimelineEntry({
  guestId: allergyGuest.id,
  body: "卵アレルギーあり（時系列メモ）",
  createdBy: "verify",
});
const attention = buildGuestAttention(allergyGuest.id);
const kurumi = attention.food.find((f) => f.label === "くるみアレルギーあり");
assert(kurumi, "other-category allergy in red box food");
assert(kurumi?.allergyConfirmed === false, "moment allergy is not confirmed");
assert(kurumi?.sourceCategoryLabel === "その他", "source category shown (other)");
const nuts = attention.food.find((f) => f.label === "ナッツアレルギー");
assert(nuts?.sourceCategoryLabel === "好きなもの", "source category shown (favorite)");
assert(
  !attention.food.some((f) => f.label === "くるみアレルギーはない"),
  "negated allergy moment not in red box",
);
assert(
  !attention.food.some((f) => f.label.includes("時系列メモ")),
  "timeline memo not promoted to red box",
);
assert(
  !attention.caution.some((c) => c.summary.includes("時系列メモ")),
  "timeline memo not in caution",
);
assert(!attention.avoidUnconfirmed, "allergy moment counts as avoid info present");
// 元の記録は元のカテゴリに残る
const knowledge = buildGuestKnowledge(allergyGuest.id);
assert(
  knowledge
    .find((g) => g.categoryId === "other")
    ?.items.some((i) => i.summary === "くるみアレルギーあり"),
  "original moment stays in other category",
);
assert(
  safetyHighlightLines(allergyGuest.id).some((l) =>
    l.includes("くるみアレルギーあり"),
  ),
  "allergy moment in safety highlight lines",
);

// --- 2+3. overlapping reservations ------------------------------------------
const guest = createGuest({ displayName: "重なり テスト" });
const resA = importReservation(`W21-A-${Date.now()}`, "重なり テスト", "a@example.com");
const resB = importReservation(`W21-B-${Date.now()}`, "重なり テスト", "b@example.com");
verifyStaffLink(resA.id, guest.id, "verify-staff");
verifyStaffLink(resB.id, guest.id, "verify-staff");

// 記録画面で扱う予約は明示指定を優先する（先頭の予約に引っ張られない）
assert(
  resolveRecordReservation(guest.id, resB.id, "2026-12-24")?.id === resB.id,
  "record reservation honors explicit selection (B)",
);
assert(
  resolveRecordReservation(guest.id, resA.id, "2026-12-24")?.id === resA.id,
  "record reservation honors explicit selection (A)",
);

// A向け・B向けの記録をそれぞれ明示紐付け、B向けはA解除で動かないこと
createGuestMoment({
  guestId: guest.id,
  categoryId: "caution",
  summary: "A向けの記録",
  createdBy: "verify",
  relatedReservationId: resA.id,
});
createGuestMoment({
  guestId: guest.id,
  categoryId: "caution",
  summary: "B向けの記録",
  createdBy: "verify",
  relatedReservationId: resB.id,
});
createTimelineEntry({
  guestId: guest.id,
  body: "B向けの時系列メモ",
  createdBy: "verify",
  relatedReservationId: resB.id,
});
addGuestAvoidance({
  guestId: guest.id,
  itemCode: "ebi",
  recordedBy: "verify",
  relatedReservationId: resB.id,
});
addGuestAvoidance({
  guestId: guest.id,
  itemCode: "soba",
  recordedBy: "verify",
  relatedReservationId: resA.id,
});

const unlinked = unlinkReservationFromGuest(resA.id, "verify-admin");
assert(unlinked.movedCounts.moments === 1, "only A moment moved");
assert(unlinked.movedCounts.timelineEntries === 0, "B timeline not moved");
assert(unlinked.movedCounts.avoidances === 1, "only A avoidance moved");
assert(
  listMomentsForGuest(guest.id).some((m) => m.summary === "B向けの記録"),
  "B moment stays on guest after A unlink",
);
assert(
  listTimelineForGuest(guest.id).some((t) => t.body === "B向けの時系列メモ"),
  "B timeline stays on guest after A unlink",
);
assert(
  listGuestAvoidances(guest.id).some((a) => a.itemCode === "ebi"),
  "B avoidance stays on guest after A unlink",
);
assert(
  listMomentsForGuest(DETACHED_GUEST_ID).some(
    (m) => m.summary === "A向けの記録" && m.relatedReservationId === resA.id,
  ),
  "A moment detached with reservation A",
);

// PR #19: Aを正しいお客様に紐付け直すとAの記録だけが引き継がれる
const relinked = resolveWithNewGuest(resA.id, { decidedBy: "verify-staff" });
assert(
  listMomentsForGuest(relinked.guestId).some((m) => m.summary === "A向けの記録"),
  "A moment handed to relinked guest",
);
assert(
  !listMomentsForGuest(relinked.guestId).some((m) => m.summary === "B向けの記録"),
  "B moment not handed over on A relink",
);
assert(
  listGuestAvoidances(relinked.guestId).some((a) => a.itemCode === "soba"),
  "A avoidance handed to relinked guest",
);
assert(
  listMomentsForGuest(guest.id).some((m) => m.summary === "B向けの記録"),
  "B moment still on original guest after A relink",
);

console.log("verify-w21: ok");
closeDb();
