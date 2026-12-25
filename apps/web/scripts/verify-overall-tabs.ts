/**
 * 全体修正案（5タブ化）の不変条件:
 * - トップは5タブだけ（リピーター/同一人物の確認/取り込みの個別タブなし）
 * - Gestリスト検索は記録された言葉の文字列一致のみで、ヒット理由を添える
 * - 滞在履歴に未来の予約を入れず、次の予約は別に返す
 * - today's Inn の行で目的と予約メモを混同しない
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { prepareIsolatedVerifyDb } from "./verify-isolated-db";

prepareIsolatedVerifyDb("overall-tabs");
if (!process.env.AUTH_SESSION_SECRET) {
  process.env.AUTH_SESSION_SECRET = "verify-test-secret-key-32chars";
}
import { closeDb } from "../src/db/client";
import { buildTodaysBrief } from "../src/lib/brief/today";
import { getFacilityToday } from "../src/lib/brief/timezone";
import {
  buildStayHistory,
  nextReservation,
} from "../src/lib/guests/stay-history";
import { searchGuests } from "../src/lib/guests/search";
import { importCanonicalRows } from "../src/lib/import/run-import";
import { addFacilityDays } from "../src/lib/import/parse-date";
import { createGuestMoment } from "../src/lib/repositories/moments";
import { upsertParty } from "../src/lib/repositories/party";
import { getReservationByExternalId } from "../src/lib/repositories/reservations";
import { upsertStayPurpose } from "../src/lib/repositories/stays";
import { createTimelineEntry } from "../src/lib/repositories/timeline";
import { resolveWithNewGuest } from "../src/lib/resolution/resolve";
import { verifyStaffLink } from "./lib/verify-link";
import { TOP_SECTION_DEFS } from "../src/app/top-sections";

function assert(cond: unknown, msg: string) {
  if (!cond) throw new Error(msg);
}

// --- トップは5タブだけ ---
assert(TOP_SECTION_DEFS.length === 5, "top has exactly 5 tabs");
assert(
  TOP_SECTION_DEFS.map((d) => d.navLabel).join(",") ===
    "today's Inn,today's Out,Stay Now,Gestリスト,Reservation",
  "tab labels match proposal",
);
assert(
  !TOP_SECTION_DEFS.some((d) =>
    ["today", "repeat", "in-house", "resolution", "guests", "import"].includes(
      d.id,
    ),
  ),
  "no repeat/resolution/import tabs",
);

const today = getFacilityToday();
const stamp = Date.now();

// 今日到着（滞在目的あり・予約メモあり）
const extArrival = `OVERALL-ARR-${stamp}`;
importCanonicalRows(
  [
    {
      external_reservation_id: extArrival,
      guest_name: "全体 花子",
      check_in: today,
      check_out: addFacilityDays(today, 2),
      email: "overall@example.com",
      phone: "090-1111-2222",
      room: "202",
      notes: "予約メモは到着が早い",
    },
  ],
  "manual",
);
const arrRes = getReservationByExternalId(extArrival)!;
const { guestId } = resolveWithNewGuest(arrRes.id, { decidedBy: "verify" });
upsertStayPurpose({
  guestId,
  reservationId: arrRes.id,
  checkInDate: arrRes.checkInDate,
  checkOutDate: arrRes.checkOutDate,
  purpose: "静養",
});
createGuestMoment({
  guestId,
  categoryId: "favorite",
  summary: "卵料理が好き",
  createdBy: "verify",
  relatedReservationId: arrRes.id,
});
createTimelineEntry({
  guestId,
  body: "朝食は静かな席を希望",
  createdBy: "verify",
  relatedReservationId: arrRes.id,
});
upsertParty(arrRes.id, guestId, {
  adultsCount: 2,
  childrenCount: 0,
  memberNames: "全体 太郎",
});

// 未来の予約（同じお客様）
const extFuture = `OVERALL-FUT-${stamp}`;
importCanonicalRows(
  [
    {
      external_reservation_id: extFuture,
      guest_name: "全体 花子",
      check_in: addFacilityDays(today, 30),
      check_out: addFacilityDays(today, 32),
      email: "overall@example.com",
      phone: "090-1111-2222",
    },
  ],
  "manual",
);
const futRes = getReservationByExternalId(extFuture)!;
verifyStaffLink(futRes.id, guestId);
upsertStayPurpose({
  guestId,
  reservationId: futRes.id,
  checkInDate: futRes.checkInDate,
  checkOutDate: futRes.checkOutDate,
  purpose: "記念日",
});

// --- today's Inn: 目的は目的、メモはメモ ---
const brief = buildTodaysBrief(today);
const arrival = brief.arrivals.find((a) => a.reservationId === arrRes.id);
assert(arrival, "arrival in brief");
assert(arrival!.purpose === "静養", "brief row carries stay purpose");
assert(
  arrival!.notes === "予約メモは到着が早い",
  "reservation memo stays as memo, not purpose",
);

// --- 滞在履歴: 未来を入れない / 次の予約 ---
const history = buildStayHistory(guestId, today);
assert(
  history.some((h) => h.reservationId === arrRes.id),
  "current stay in history",
);
assert(
  !history.some((h) => h.reservationId === futRes.id),
  "future reservation not in stay history",
);
const next = nextReservation(guestId, today);
assert(next?.reservationId === futRes.id, "next reservation is the future one");
assert(next?.checkInDate === futRes.checkInDate, "next reservation date visible");

// --- Gestリスト検索: 記録された言葉で探す ---
const byRecord = searchGuests("卵料理");
assert(
  byRecord.some(
    (r) =>
      r.id === guestId &&
      r.hits.some((h) => h.label === "好きなもの" && h.text.includes("卵料理")),
  ),
  "search by recorded words returns hit reason",
);
assert(
  searchGuests("静養").some((r) => r.id === guestId),
  "search by stay purpose",
);
assert(
  searchGuests("予約メモは到着が早い").some((r) => r.id === guestId),
  "search by reservation memo",
);
assert(
  searchGuests("全体 太郎").some((r) =>
    r.hits.some((h) => h.label === "同行"),
  ) || searchGuests("太郎").some((r) => r.id === guestId),
  "search by companion",
);
assert(
  searchGuests("09011112222").some((r) => r.id === guestId),
  "search by phone digits",
);
assert(
  searchGuests(today).some((r) => r.id === guestId),
  "search by stay date",
);
assert(
  searchGuests("202").some((r) => r.id === guestId),
  "search by room",
);
const byNote = searchGuests("静かな席");
assert(
  byNote.some(
    (r) => r.id === guestId && r.hits.some((h) => h.label === "メモ"),
  ),
  "timeline memo is searchable as a plain memo hit",
);
// 言葉が違うだけの記録は拾わない（類似検索は入れない）
assert(
  !searchGuests("オムレツを喜んでいた").some((r) => r.id === guestId),
  "no fuzzy/similar search",
);
assert(
  searchGuests("").some((r) => r.id === guestId),
  "empty query lists all guests",
);

// --- 同一人物の確認の数え方（本日の到着だけ・二重に数えない・線は候補だけ） ---
import { syncRepeatMatchSuggestion } from "../src/lib/repositories/repeat-match";

// 過去に来たお客様（今日の到着で同名・同連絡先の予約が来ると候補になる）
const extPastGuest = `OVERALL-PAST-${stamp}`;
importCanonicalRows(
  [
    {
      external_reservation_id: extPastGuest,
      guest_name: "候補 次郎",
      check_in: addFacilityDays(today, -90),
      check_out: addFacilityDays(today, -88),
      email: "candidate@example.com",
      phone: "090-3333-4444",
    },
  ],
  "manual",
);
const pastGuestRes = getReservationByExternalId(extPastGuest)!;
const { guestId: candidateGuestId } = resolveWithNewGuest(pastGuestRes.id, {
  decidedBy: "verify",
});

// 今日到着・候補が出る紐付け待ち
const extCandArr = `OVERALL-CAND-${stamp}`;
importCanonicalRows(
  [
    {
      external_reservation_id: extCandArr,
      guest_name: "候補 次郎",
      check_in: today,
      check_out: addFacilityDays(today, 1),
      email: "candidate@example.com",
      phone: "090-3333-4444",
    },
  ],
  "manual",
);
const candRes = getReservationByExternalId(extCandArr)!;
syncRepeatMatchSuggestion(candRes.id);

// 今日到着・候補のない紐付け待ち（初めてのお客様）
const extNewArr = `OVERALL-NEW-${stamp}`;
importCanonicalRows(
  [
    {
      external_reservation_id: extNewArr,
      guest_name: "初回 三郎",
      check_in: today,
      check_out: addFacilityDays(today, 1),
      email: "first@example.com",
      phone: "090-5555-6666",
    },
  ],
  "manual",
);
const newRes = getReservationByExternalId(extNewArr)!;
syncRepeatMatchSuggestion(newRes.id);

// 未来の紐付け待ち（本日の到着ではないので数に入らない）
const extFutureUnres = `OVERALL-FUTUNRES-${stamp}`;
importCanonicalRows(
  [
    {
      external_reservation_id: extFutureUnres,
      guest_name: "未来 四郎",
      check_in: addFacilityDays(today, 10),
      check_out: addFacilityDays(today, 11),
      email: "future-unres@example.com",
      phone: "090-7777-8888",
    },
  ],
  "manual",
);

const brief2 = buildTodaysBrief(today);
assert(
  brief2.identityCandidateReservationIds.includes(candRes.id),
  "arrival with a pending candidate is a red-line target",
);
assert(
  !brief2.identityCandidateReservationIds.includes(newRes.id),
  "first-time arrival without a candidate has no red line",
);
assert(
  brief2.identityCheckCount === 2,
  "identity check counts today's candidate + today's awaiting-link once each (no double count, no future reservations)",
);
void candidateGuestId;

// --- 画面側の配線 ---
const topShell = readFileSync(
  join(__dirname, "../src/app/top-shell.tsx"),
  "utf8",
);
assert(topShell.includes('href="/import"'), "import reachable from top header");
assert(
  topShell.includes("IdentityCheckPanel"),
  "identity check shown at top of today's Inn",
);
assert(
  topShell.includes("MobilePreview") && topShell.includes("を開く"),
  "mobile shows a left-card preview with an open button",
);
assert(
  topShell.includes("mobileFull") && topShell.includes("一覧に戻る"),
  "mobile open button switches to a full-screen detail with a way back",
);
assert(
  topShell.includes("needsCheck") && topShell.includes("border-red-400"),
  "identity-check candidates are marked with a red line in the mobile arrivals",
);
assert(
  topShell.includes("identityCandidateReservationIds") &&
    topShell.includes("identityCheckCount"),
  "mobile red line and the check count come from the brief's identity-check fields",
);
assert(
  topShell.includes("MobileGuestSearch") && topShell.includes("hit.label"),
  "mobile guest card is a search screen showing why each guest matched",
);
assert(
  topShell.includes("replaceState") && topShell.includes("view"),
  "tab switches do not stack history; the full view is in the URL",
);
const guestPage = readFileSync(
  join(__dirname, "../src/app/guests/[id]/page.tsx"),
  "utf8",
);
assert(
  guestPage.includes("safeReturnPath") && guestPage.includes("RepeatPrepSection"),
  "guest page returns to where it was opened from and shows the repeat-prep section",
);
const banner = readFileSync(
  join(__dirname, "../src/app/resolution/[id]/repeat-match-banner.tsx"),
  "utf8",
);
assert(
  !banner.includes("連絡先や名前が食い違っています"),
  "caution confirm text no longer claims a mismatch unconditionally",
);
const recordPage = readFileSync(
  join(__dirname, "../src/app/guests/[id]/record/page.tsx"),
  "utf8",
);
assert(
  recordPage.indexOf("対象の予約と滞在目的") <
    recordPage.indexOf("<ProfileGapsPanel"),
  "stay purpose section is above profile capture on record page",
);
assert(
  recordPage.includes("reservationLabel={reservationLabel(current)}"),
  "purpose form shows which reservation it targets",
);

console.log("verify-overall-tabs: ok");
closeDb();
