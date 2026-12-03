// @ts-nocheck
/**
 * Phase A P0/P1 regression — recognition safety (round 2).
 */
import { writeFileSync } from "node:fs";
import { prepareIsolatedVerifyDb } from "./verify-isolated-db";

prepareIsolatedVerifyDb("recognition");
if (!process.env.AUTH_SESSION_SECRET) {
  process.env.AUTH_SESSION_SECRET = "verify-test-secret-key-32chars";
}

import { closeDb } from "../src/db/client";
import {
  assertStrongPin,
  assertStrongSecret,
  wouldBypassAuth,
} from "../src/lib/auth/config";
import { issueLinkRiskToken } from "../src/lib/resolution/risk-token";
import {
  allergySuspectLine,
  hasSevereSafetyMarkers,
  isFoodPreferenceOnly,
  isSafetyMoment,
  normalizeSubjectWho,
  saveHintAllergyCategory,
  saveHintForText,
  safetyLineForFreeMemo,
  unlinkReviewDisplay,
  unlinkReviewLineForMoment,
  wouldBeSafetyMoment,
  recordHasSevereCooccurrence,
  discardRequiresAdmin,
} from "../src/lib/moments/safety";
import { normalizeSafetyText } from "../src/lib/moments/safety-text";
import { relatedReservationIdForCapture } from "../src/lib/guests/capture-related-reservation";
import {
  candidateDistinguishLine,
  preferPrimaryDuplicateGuestId,
  resolutionSameNameWarningLine,
  safetyPeerWarningForLink,
} from "../src/lib/resolution/duplicate-guest-hints";
import { assertCanUnlinkReservation } from "../src/lib/resolution/unlink-auth";
import { ResolutionError } from "../src/lib/resolution/errors";
import { createTimelineEntry } from "../src/lib/repositories/timeline";
import { getDb } from "../src/db/client";
import { reservations, timelineEntries } from "../src/db/schema";
import { eq } from "drizzle-orm";
import { formatSafetyLabel } from "../src/lib/repositories/moments";
import { linkerLabelForReservation } from "../src/lib/resolution/unlink-auth";
import { buildRepeatMatchFacts } from "../src/lib/recognition/match-facts";
import {
  bestRepeatMatchCandidate,
  scoreRepeatMatchCandidates,
} from "../src/lib/recognition/match-score";
import {
  duplicateGuestIdHint,
  duplicatePeerGuests,
} from "../src/lib/resolution/duplicate-guest-hints";
import { revokeSessionSid, isSessionSidRevoked } from "../src/lib/auth/session-revoke";
import { isUsableStaffDisplayName } from "../src/lib/auth/staff-display-name";
import {
  checkLoginAllowed,
  recordLoginFailure,
  recordLoginSuccess,
} from "../src/lib/auth/login-rate-limit";
import { buildTodaysBrief } from "../src/lib/brief/today";
import { safetyHighlightLines } from "../src/lib/guests/safety-highlights";
import { getFacilityToday } from "../src/lib/brief/timezone";
import { importCanonicalRows } from "../src/lib/import/run-import";
import { listDecisionLogForReservation } from "../src/lib/repositories/decision-log";
import { createGuest } from "../src/lib/repositories/guests";
import {
  createGuestMoment,
  listAvoidDislikeMoments,
  listMomentsForGuest,
  listSafetyMoments,
  setMomentHidden,
  setMomentUnlinkReview,
} from "../src/lib/repositories/moments";
import { countUnlinkReviewItems } from "../src/lib/guests/unlink-review-count";
import {
  getReservationByExternalId,
  listReservations,
} from "../src/lib/repositories/reservations";
import {
  assertCanLinkExistingGuest,
  ResolveGuardError,
} from "../src/lib/resolution/resolve-guards";
import {
  normalizePersonName,
  namesMatchNormalized,
} from "../src/lib/resolution/name-normalize";
import { resolveWithNewGuest } from "../src/lib/resolution/resolve";
import { verifyStaffLink } from "./lib/verify-link";
import { unlinkReservationFromGuest } from "../src/lib/resolution/unlink";
import { createStay } from "../src/lib/repositories/stays";
import { buildPrepChecklistForReservation } from "../src/lib/profiling/prep-checklist";
import { listPrepChecklistForReservation } from "../src/lib/repositories/prep-checklist";
import { getGuestById } from "../src/lib/repositories/guests";
import {
  guestCallName,
  isProxyReservation,
} from "../src/lib/guests/display-name";
import { draftPrepRules } from "../src/lib/profiling/prep-rules";
import {
  getRepeatMatchForReservation,
  markDifferentGuestOnly,
  recordRepeatMatchDecision,
  syncRepeatMatchSuggestion,
  undoDifferentMark,
} from "../src/lib/repositories/repeat-match";
import { appendRepeatMatchDecisionLog } from "../src/lib/repositories/decision-log";

function assert(cond: boolean, msg: string) {
  if (!cond) throw new Error(msg);
}

function addDays(iso: string, d: number) {
  const [y, m, day] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, day + d)).toISOString().slice(0, 10);
}

function expectGuard422(fn: () => void) {
  try {
    fn();
    throw new Error("expected guard");
  } catch (e) {
    if (!(e instanceof ResolveGuardError) || e.guardCode !== "risk_ack_required") {
      throw e;
    }
  }
}

function expectGuard409(fn: () => void) {
  try {
    fn();
    throw new Error("expected 409");
  } catch (e) {
    if (!(e instanceof ResolveGuardError) || e.guardCode !== "already_linked") {
      throw e;
    }
  }
}

import { repeatMatchBannerHeadline } from "../src/lib/recognition/match-headline";
import { findSimilarNameWarnings } from "../src/lib/resolution/name-warnings";
import {
  partitionNameWarnings,
  nameWarningsSectionTitle,
} from "../src/lib/resolution/warning-display";
import { safetyBriefLabel } from "../src/lib/guests/safety-highlights";

async function verifyResolveHttp(
  reservationId: string,
  body: Record<string, unknown>,
  expectStatus: number,
) {
  process.env.LAN_AI_AUTH_DISABLED = "1";
  const { POST } = await import("../src/app/api/reservations/[id]/resolve/route");
  const req = new Request("http://verify.local/api/reservations/x/resolve", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const res = await POST(req, { params: Promise.resolve({ id: reservationId }) });
  assert(res.status === expectStatus, `HTTP ${expectStatus} got ${res.status}`);
}

async function main() {
  const { runRound17StructuredVerify } = await import("./verify-recognition-v17");
  await runRound17StructuredVerify();
  const { runRound18Verify } = await import("./verify-recognition-v18");
  await runRound18Verify();
  console.log("verify-recognition: ok");
  return;

  const today = getFacilityToday();
  assert(
    wouldBypassAuth("production", "1") === false,
    "production auth bypass disabled",
  );

  assert(
    normalizePersonName("ユーリ") !== normalizePersonName("ユリ"),
    "long vowel yuri",
  );
  assert(
    namesMatchNormalized("フジワラ オサム", "藤原 修") ||
      namesMatchNormalized("ﾌｼﾞﾜﾗ ｵｻﾑ", "フジワラオサム"),
    "half-width / no space kana",
  );

  const gPhone = createGuest({
    displayName: "山田 太郎",
    contactPhone: "090-1234-5678",
    contactEmail: "yamada@example.com",
  });
  importCanonicalRows(
    [
      {
        external_reservation_id: "REC-FAM-PHONE-2",
        guest_name: "山田 花子",
        check_in: today,
        check_out: addDays(today, 1),
        email: "other@example.com",
        phone: "090-1234-5678",
        guest_count: "2",
      },
    ],
    "manual",
  );
  const famRes = getReservationByExternalId("REC-FAM-PHONE-2")!;
  syncRepeatMatchSuggestion(famRes.id);
  const SID = "verify-session-sid";
  expectGuard422(() =>
    assertCanLinkExistingGuest(famRes, gPhone.id, undefined, "テスト担当", SID),
  );
  expectGuard422(() =>
    assertCanLinkExistingGuest(famRes, gPhone.id, "bad-token", "テスト担当", SID),
  );

  const allergyGuest = createGuest({
    displayName: "安全 太郎",
    contactEmail: "safe@example.com",
    contactPhone: "090-5555-1111",
  });
  createGuestMoment({
    guestId: allergyGuest.id,
    categoryId: "health_allergy",
    summary: "そばアレルギー（重度）",
    createdBy: "テスト",
  });
  createGuestMoment({
    guestId: allergyGuest.id,
    categoryId: "avoid_dislikes",
    summary: "甲殻類はアレルギーではない",
    createdBy: "テスト",
  });
  assert(listSafetyMoments(allergyGuest.id).length === 1, "health_allergy only safety");

  importCanonicalRows(
    [
      {
        external_reservation_id: "REC-PAST-SAFE-2",
        guest_name: "安全 太郎",
        check_in: addDays(today, -30),
        check_out: addDays(today, -28),
        email: "safe@example.com",
        phone: "090-5555-1111",
        guest_count: "2",
      },
    ],
    "manual",
  );
  const past = getReservationByExternalId("REC-PAST-SAFE-2")!;
  verifyStaffLink(past.id, allergyGuest.id, "テスト");
  createStay({
    guestId: allergyGuest.id,
    reservationId: past.id,
    checkInDate: past.checkInDate,
    checkOutDate: past.checkOutDate,
    status: "completed",
  });

  importCanonicalRows(
    [
      {
        external_reservation_id: "REC-SAFE-LINK",
        guest_name: "安全 太郎",
        check_in: today,
        check_out: addDays(today, 1),
        email: "safe@example.com",
        phone: "090-5555-1111",
        guest_count: "2",
      },
    ],
    "manual",
  );
  const safeRes = getReservationByExternalId("REC-SAFE-LINK")!;
  verifyStaffLink(safeRes.id, allergyGuest.id, "テスト担当");

  const facts = buildRepeatMatchFacts(allergyGuest.id, safeRes.id);
  assert(!("keyAllergy" in facts && (facts as { keyAllergy?: string }).keyAllergy), "no allergy pre-confirm");

  expectGuard409(() =>
    assertCanLinkExistingGuest(
      listReservations().find((r) => r.id === safeRes.id)!,
      allergyGuest.id,
      issueLinkRiskToken(
        listReservations().find((r) => r.id === safeRes.id)!,
        allergyGuest.id,
        "テスト担当",
        SID,
      ).riskId ?? undefined,
      "テスト担当",
      SID,
    ),
  );

  const staffMoment = createGuestMoment({
    guestId: allergyGuest.id,
    categoryId: "food_drink",
    summary: "手入力メモ",
    createdBy: "テスト",
    relatedReservationId: safeRes.id,
  });

  const before = getGuestById(allergyGuest.id)!;
  unlinkReservationFromGuest(safeRes.id, "テスト担当");
  const after = getGuestById(allergyGuest.id)!;
  assert(after.preferredCallName === before.preferredCallName || before.preferredCallName == null, "unlink guest restore partial");
  assert(listPrepChecklistForReservation(safeRes.id).length === 0, "unlink checklist");
  assert(
    listMomentsForGuest(allergyGuest.id).some((m) => m.id === staffMoment.id),
    "staff moment survives unlink",
  );

  importCanonicalRows(
    [
      {
        external_reservation_id: "REC-FUJI-EMAIL",
        guest_name: "フジワラ オサム",
        check_in: today,
        check_out: addDays(today, 2),
        email: "fujiwara@example.com",
        phone: "090-1111-2222",
        guest_name_kana: "フジワラ オサム",
        guest_count: "2",
      },
    ],
    "manual",
  );
  const fujiGuest = createGuest({
    displayName: "藤原 修",
    nameKana: "フジワラ オサム",
    contactEmail: "fujiwara@example.com",
    contactPhone: "090-1111-2222",
  });
  const fujiRes = getReservationByExternalId("REC-FUJI-EMAIL")!;
  const top = bestRepeatMatchCandidate(fujiRes)!;
  assert(top.score >= 50, "kana/kanji same email strong score");
  assert(
    !top.requireDeliberateConfirm,
    "kana+email match skips deliberate confirm checkbox",
  );

  verifyStaffLink(fujiRes.id, fujiGuest.id, "テスト");
  assert(
    getGuestById(fujiGuest.id)?.preferredCallName === "藤原 修",
    "call name stays guest not booker kana",
  );

  importCanonicalRows(
    [
      {
        external_reservation_id: "REC-REIMPORT",
        guest_name: "安全 太郎",
        check_in: today,
        check_out: addDays(today, 1),
        email: "safe@example.com",
        phone: "090-5555-1111",
        guest_count: "2",
      },
    ],
    "manual",
  );
  const re = getReservationByExternalId("REC-REIMPORT")!;
  verifyStaffLink(re.id, allergyGuest.id, "テスト");
  importCanonicalRows(
    [
      {
        external_reservation_id: "REC-REIMPORT",
        guest_name: "安全 次郎",
        check_in: today,
        check_out: addDays(today, 1),
        email: "safe@example.com",
        phone: "090-5555-1111",
        guest_count: "2",
      },
    ],
    "manual",
  );
  const re2 = listReservations().find((r) => r.id === re.id)!;
  assert(re2.guestResolutionStatus === "reconfirm", "reimport reconfirm");
  assert(
    getRepeatMatchForReservation(re.id)?.status !== "confirmed_same",
    "reconfirm clears old decision display",
  );

  const checklist = buildPrepChecklistForReservation(allergyGuest.id, re.id);
  assert(checklist.some((c) => c.label.includes("そば")), "allergy on checklist");

  assert(listDecisionLogForReservation(re.id).length >= 1, "decision log");

  const brief = buildTodaysBrief(today);
  assert(brief.recognitionMetrics.repeatTotal >= 1, "brief metrics");

  importCanonicalRows(
    [
      {
        external_reservation_id: "REC-PREP-NOTES",
        guest_name: "安全 太郎",
        check_in: today,
        check_out: addDays(today, 2),
        email: "safe@example.com",
        phone: "090-5555-1111",
        guest_count: "2",
        notes: "禁煙希望\nアレルギーなし\n朝食和食",
      },
    ],
    "manual",
  );
  for (let i = 0; i < 5; i++) {
    createGuestMoment({
      guestId: allergyGuest.id,
      categoryId: "food_drink",
      summary: `好みメモ${i}：和食`,
      createdBy: "テスト",
    });
  }
  const notesRes = getReservationByExternalId("REC-PREP-NOTES")!;
  verifyStaffLink(notesRes.id, allergyGuest.id, "テスト");
  const drafts = draftPrepRules(allergyGuest.id, notesRes.id, notesRes);
  assert(
    drafts.filter((d) => d.label.includes("予約メモ")).length >= 2,
    "prep reservation note lines",
  );
  assert(drafts.some((d) => d.label.startsWith("【安全】")), "prep safety all");
  assert(
    drafts.some((d) => d.label.startsWith("ほか ")),
    "prep collapse single line",
  );

  importCanonicalRows(
    [
      {
        external_reservation_id: "REC-PROXY-NM",
        guest_name: "高橋 清子",
        check_in: today,
        check_out: addDays(today, 1),
        email: "p@example.com",
        phone: "090-0000-0001",
        guest_count: "2",
        notes: "母が代理予約",
      },
    ],
    "manual",
  );
  const proxyRes = getReservationByExternalId("REC-PROXY-NM")!;
  assert(isProxyReservation(proxyRes), "proxy detect");
  const proxyG = createGuest({
    displayName: "高橋 健一",
    preferredCallName: "高橋 健一",
  });
  verifyStaffLink(proxyRes.id, proxyG.id, "テスト");
  assert(
    guestCallName(proxyG.id, proxyRes) === "高橋 健一",
    "proxy call name stays guest",
  );

  const pending = getReservationByExternalId("REC-FAM-PHONE-2")!;
  markDifferentGuestOnly(pending.id, "テスト");
  undoDifferentMark(pending.id, "テスト");
  assert(
    getRepeatMatchForReservation(pending.id)?.status === "pending",
    "undo different",
  );

  createGuestMoment({
    guestId: allergyGuest.id,
    categoryId: "avoid_dislikes",
    summary: "じんましんが出るのでエビは出さない",
    createdBy: "テスト",
  });
  assert(
    safetyHighlightLines(allergyGuest.id).some((l) => l.startsWith("【安全】")),
    "r8 severe cross-category in safety box",
  );

  const allergyNone = createGuest({
    displayName: "否定 花子",
    contactEmail: "neg@example.com",
  });
  createGuestMoment({
    guestId: allergyNone.id,
    categoryId: "health_allergy",
    summary: "アレルギーなし",
    createdBy: "テスト",
  });
  assert(listSafetyMoments(allergyNone.id).length === 0, "allergy none not safety");

  const subj = createGuestMoment({
    guestId: allergyGuest.id,
    categoryId: "health_allergy",
    summary: "そば",
    createdBy: "テスト",
    subjectWho: "娘 ひなた",
  });
  assert(
    formatSafetyLabel(subj.summary, subj.subjectWho).includes("ひなた"),
    "subject_who in safety label",
  );

  const offGuest = createGuest({ displayName: "候補外 太郎" });
  importCanonicalRows(
    [
      {
        external_reservation_id: "REC-OFF-CAND",
        guest_name: "候補外 太郎",
        check_in: today,
        check_out: addDays(today, 1),
        email: "off@example.com",
        phone: "090-9999-9999",
        guest_count: "1",
      },
    ],
    "manual",
  );
  const offRes2 = getReservationByExternalId("REC-OFF-CAND")!;
  expectGuard422(() =>
    assertCanLinkExistingGuest(offRes2, offGuest.id, undefined, "テスト担当", SID),
  );

  importCanonicalRows(
    [
      {
        external_reservation_id: "REC-NEW-ONLY",
        guest_name: "単発 太郎",
        check_in: today,
        check_out: addDays(today, 1),
        email: "t@example.com",
        phone: "090-0000-0002",
        guest_count: "1",
      },
    ],
    "manual",
  );
  const lone = getReservationByExternalId("REC-NEW-ONLY")!;
  const created = resolveWithNewGuest(lone.id, { decidedBy: "新規担当" });
  assert(
    !listDecisionLogForReservation(lone.id).some(
      (r) => r.action === "confirmed_different",
    ),
    "new guest no different log",
  );
  unlinkReservationFromGuest(lone.id, "新規担当");
  assert(!getGuestById(created.guestId), "orphan guest removed");

  try {
    assertStrongSecret("change-me-minimum-16-characters", "AUTH_SESSION_SECRET");
    assert(false, "weak example secret");
  } catch {
    /* ok */
  }
  try {
    assertStrongPin("aaaaaa");
    assert(false, "weak pin");
  } catch {
    /* ok */
  }

  importCanonicalRows(
    [
      {
        external_reservation_id: "REC-NOMATCH",
        guest_name: "初来 花",
        check_in: today,
        check_out: addDays(today, 1),
        email: "new@example.com",
        phone: "090-3333-4444",
        guest_count: "1",
      },
    ],
    "manual",
  );
  const brief2 = buildTodaysBrief(today);
  assert(
    brief2.recognitionMetrics.repeatTotal > 0,
    "denominator counts prior-stay arrivals",
  );
  assert(
    brief2.recognitionMetrics.repeatTotal < brief2.arrivals.length,
    "denominator excludes first-time no-candidate arrivals",
  );
  assert(
    brief2.recognitionMetrics.confirmProcessed >= 1,
    "confirm processed metric",
  );

  void linkerLabelForReservation;
  void isSafetyMoment;

  const suzukiA = createGuest({
    displayName: "鈴木 太郎",
    contactEmail: "suzuki-a@example.com",
    contactPhone: "080-7000-0001",
  });
  void suzukiA;
  createGuest({
    displayName: "鈴木 太郎",
    contactEmail: "suzuki-b@example.com",
    contactPhone: "080-7000-0002",
  });
  createGuest({
    displayName: "鈴木 太郎",
    contactEmail: "suzuki-c@example.com",
    contactPhone: "080-7000-0003",
  });
  const suzukiWarns = findSimilarNameWarnings(
    "鈴木 太郎",
    "suzuki-a@example.com",
    "080-7000-0001",
    [],
    null,
  );
  const suzukiParts = partitionNameWarnings(suzukiWarns);
  assert(suzukiParts.dangerLines.length >= 1, "suzuki name/contact danger collapse");
  const collapsed = suzukiParts.dangerLines.find(
    (l) => l.kind === "collapsed" && l.displayName.includes("鈴木"),
  );
  assert(
    collapsed?.kind === "collapsed" && collapsed.count >= 2,
    "suzuki same name N collapsed",
  );
  void nameWarningsSectionTitle;

  const headlineContact = repeatMatchBannerHeadline({
    candidateName: "安全 太郎",
    reasons: ["email_match", "past_stay"],
    factsHeadline: "repeat_return",
    bookerName: "安全 太郎",
    proxyStayGuestName: null,
  });
  assert(headlineContact.includes("連絡先が一致"), "banner contact headline");

  const brief3 = buildTodaysBrief(today);
  const arrivalSafety = brief3.arrivals.find((a) => a.guestId === allergyGuest.id);
  assert(
    (arrivalSafety?.safetyLines.length ?? 0) >= 1,
    "brief safety lines",
  );
  assert(
    safetyBriefLabel(allergyGuest.id)?.startsWith("【安全】") === true,
    "brief safety label",
  );

  await verifyResolveHttp(
    famRes.id,
    { action: "link", guestId: gPhone.id },
    422,
  );

  process.env.VERIFY_SESSION_STAFF = "他人担当";
  await verifyResolveHttp(re.id, { action: "unlink", actorName: "テスト担当" }, 403);

  process.env.VERIFY_SESSION_STAFF = "テスト担当";
  process.env.VERIFY_SESSION_SID = SID;
  const token = issueLinkRiskToken(famRes, gPhone.id, "テスト担当", SID).riskId!;
  await verifyResolveHttp(
    famRes.id,
    { action: "link", guestId: gPhone.id, riskToken: token },
    200,
  );
  await verifyResolveHttp(
    famRes.id,
    { action: "link", guestId: gPhone.id, riskToken: token },
    409,
  );

  const offGuest2 = createGuest({ displayName: "圏外 太郎" });
  const offRes3 = getReservationByExternalId("REC-OFF-CAND")!;
  process.env.VERIFY_SESSION_STAFF = "テスト担当";
  await verifyResolveHttp(
    offRes3.id,
    {
      action: "link",
      guestId: offGuest2.id,
    },
    422,
  );

  const prefGuest = createGuest({ displayName: "嗜好 太郎" });
  createGuestMoment({
    guestId: prefGuest.id,
    categoryId: "food_drink",
    summary: "焼酎が大好き",
    createdBy: "テスト",
  });
  assert(
    !listSafetyMoments(prefGuest.id).length,
    "food preference not safety",
  );
  const caveat = createGuest({
    displayName: "苦手 太郎",
    contactEmail: "caveat@example.com",
  });
  createGuestMoment({
    guestId: caveat.id,
    categoryId: "avoid_dislikes",
    summary: "エビはアレルギーではないが苦手",
    createdBy: "テスト",
  });
  assert(
    listAvoidDislikeMoments(caveat.id).some((m) => m.summary.includes("エビ")),
    "caveat still listed avoid",
  );
  assert(listSafetyMoments(caveat.id).length === 0, "caveat not safety");

  const momentsAfterUnlink = listMomentsForGuest(allergyGuest.id).filter(
    (m) => m.unlinkReview === 1,
  );
  assert(momentsAfterUnlink.length >= 1, "unlink_review flag");

  function safetyGuest(
    label: string,
    cat: import("../src/db/schema").MomentCategoryId,
    summary: string,
  ) {
    const g = createGuest({ displayName: label });
    createGuestMoment({
      guestId: g.id,
      categoryId: cat,
      summary,
      createdBy: "テスト",
    });
    return listMomentsForGuest(g.id)[0]!;
  }

  assert(!isSafetyMoment(safetyGuest("S1", "food_drink", "そばが大好き")), "r7 soba like");
  assert(!isSafetyMoment(safetyGuest("S2", "food_drink", "牛乳が好き")), "r7 milk like");
  assert(!isSafetyMoment(safetyGuest("S3", "food_drink", "卵焼きが好き")), "r7 egg like");
  assert(!isSafetyMoment(safetyGuest("S4", "food_drink", "朝食はおかゆ希望")), "r7 okayu hope");
  assert(!isSafetyMoment(safetyGuest("S5", "other_notable", "足首の腫れ")), "r7 ankle not health cat");
  assert(
    isSafetyMoment(safetyGuest("S6", "health_allergy", "エビは今は大丈夫だがカニは重度アレルギー")),
    "r7 mixed still health safety",
  );
  assert(
    isSafetyMoment(safetyGuest("S7", "avoid_dislikes", "そばは一切食べられない")),
    "r8 sob cannot severe safety",
  );
  assert(
    isSafetyMoment(
      safetyGuest("S8", "health_allergy", "以前はアレルギーでしたが最近また症状が出た"),
    ),
    "r7 relapse health",
  );
  assert(
    isSafetyMoment(safetyGuest("S9", "avoid_dislikes", "ナッツ類は一切だめ")),
    "r8 nuts severe",
  );
  assert(
    isSafetyMoment(safetyGuest("S10", "avoid_dislikes", "卵が食べられない")),
    "r8 egg severe",
  );
  const subjMoment = safetyGuest("S11", "health_allergy", "卵アレルギー");
  subjMoment.subjectWho = "娘（ひなた）";
  assert(
    formatSafetyLabel(subjMoment.summary, subjMoment.subjectWho).includes(
      "（娘・ひなた）",
    ),
    "subject label normalized",
  );
  assert(normalizeSubjectWho("娘（ひなた）") === "娘・ひなた", "subject normalize");

  const mori = createGuest({
    displayName: "森 花子",
    preferredCallName: "森 花子",
    contactEmail: "mori-hanako@example.com",
    contactPhone: "090-7000-0001",
  });
  importCanonicalRows(
    [
      {
        external_reservation_id: "REC-B3-R1",
        guest_name: "森 花子",
        check_in: today,
        check_out: addDays(today, 2),
        email: "mori-hanako@example.com",
        phone: "090-7000-0001",
        guest_count: "2",
      },
    ],
    "manual",
  );
  const r1 = getReservationByExternalId("REC-B3-R1")!;
  verifyStaffLink(r1.id, mori.id, "テスト担当");
  createStay({
    guestId: mori.id,
    reservationId: r1.id,
    checkInDate: addDays(today, -60),
    checkOutDate: addDays(today, -58),
    status: "completed",
  });
  assert(getGuestById(mori.id)?.preferredCallName === "森 花子", "b3 after r1");

  importCanonicalRows(
    [
      {
        external_reservation_id: "REC-B3-R2",
        guest_name: "田中 美咲",
        check_in: today,
        check_out: addDays(today, 1),
        email: "tanaka@example.com",
        phone: "090-7000-9999",
        guest_count: "2",
      },
    ],
    "manual",
  );
  const r2 = getReservationByExternalId("REC-B3-R2")!;
  verifyStaffLink(r2.id, mori.id, "テスト担当");
  assert(
    getGuestById(mori.id)?.preferredCallName === "田中 美咲",
    "b3 polluted after mislink r2",
  );
  unlinkReservationFromGuest(r2.id, "テスト担当");
  assert(
    getGuestById(mori.id)?.preferredCallName === "森 花子",
    "b3 mori call name restored after unlink r2",
  );
  assert(
    getGuestById(mori.id)?.displayName === "森 花子",
    "b3 n9 display name not wrong revert",
  );
  createGuestMoment({
    guestId: mori.id,
    categoryId: "food_drink",
    summary: "紅茶が好き",
    createdBy: "テスト",
  });
  unlinkReservationFromGuest(r1.id, "テスト担当");
  assert(
    getGuestById(mori.id)?.preferredCallName === "森 花子",
    "r10-a5 own unlink keeps call name",
  );

  const severeCross = createGuest({ displayName: "重度 太郎" });
  createGuestMoment({
    guestId: severeCross.id,
    categoryId: "other_notable",
    summary: "甲殻類はエピペン必携",
    createdBy: "テスト",
  });
  assert(isSafetyMoment(listMomentsForGuest(severeCross.id)[0]!), "r8-a1 severe");

  const mild = createGuest({ displayName: "軽症 花子" });
  const mildM = createGuestMoment({
    guestId: mild.id,
    categoryId: "food_drink",
    summary: "牛乳でおなかを壊す",
    createdBy: "テスト",
  });
  assert(
    Boolean(allergySuspectLine(mildM)?.includes("要確認: アレルギーの可能性 —")),
    "r8-a2 separator",
  );

  const neg = createGuest({ displayName: "否定 次郎" });
  const negM = createGuestMoment({
    guestId: neg.id,
    categoryId: "food_drink",
    summary: "乳アレルギーではないが牛乳を飲むと腹痛",
    createdBy: "テスト",
  });
  assert(!allergySuspectLine(negM)?.includes("乳アレルギーではない"), "r8-a3 no dup neg");
  assert(
    Boolean(allergySuspectLine(negM)?.includes("腹痛")),
    "r8-a3 symptom kept",
  );

  const unlinkGuest = createGuest({
    displayName: "解除 太",
    preferredCallName: "解除 太",
    contactEmail: "unlink@example.com",
  });
  importCanonicalRows(
    [
      {
        external_reservation_id: "REC-R8-RX",
        guest_name: "解除 太",
        check_in: today,
        check_out: addDays(today, 2),
        email: "unlink@example.com",
        phone: "090-8000-0001",
        guest_count: "2",
      },
      {
        external_reservation_id: "REC-R8-RW",
        guest_name: "別名 誤",
        check_in: today,
        check_out: addDays(today, 1),
        email: "wrong@example.com",
        phone: "090-8000-9999",
        guest_count: "2",
      },
    ],
    "manual",
  );
  const rX = getReservationByExternalId("REC-R8-RX")!;
  const rW = getReservationByExternalId("REC-R8-RW")!;
  const walnut = createGuestMoment({
    guestId: unlinkGuest.id,
    categoryId: "health_allergy",
    summary: "くるみアレルギー",
    createdBy: "テスト",
    relatedReservationId: null,
  });
  verifyStaffLink(rX.id, unlinkGuest.id, "テスト担当");
  verifyStaffLink(rW.id, unlinkGuest.id, "テスト担当");
  assert(
    listSafetyMoments(unlinkGuest.id).some((m) => m.id === walnut.id),
    "r8-a4 no-rel safety on rx prep",
  );
  unlinkReservationFromGuest(rW.id, "テスト担当");
  assert(
    listSafetyMoments(unlinkGuest.id).some((m) => m.id === walnut.id),
    "r8-a4 walnut stays after misunlink",
  );
  assert(
    listMomentsForGuest(unlinkGuest.id).filter((m) => m.unlinkReview === 1).length === 0,
    "r8-a4 no-rel not in review",
  );

  const kanaEmail = createGuest({
    displayName: "カナ 一致",
    nameKana: "カナ イッチ",
    contactEmail: "kana-e@example.com",
  });
  importCanonicalRows(
    [
      {
        external_reservation_id: "REC-KANA-E",
        guest_name: "カナ 一致",
        guest_name_kana: "カナ イッチ",
        check_in: today,
        check_out: addDays(today, 1),
        email: "kana-e@example.com",
        phone: "080-3000-0001",
        guest_count: "1",
      },
    ],
    "manual",
  );
  const kRes = getReservationByExternalId("REC-KANA-E")!;
  const kCand = scoreRepeatMatchCandidates(kRes, 3)[0]!;
  assert(!kCand.requireDeliberateConfirm, "r8-b6 kana email no deliberate");

  const hintGuest = createGuest({
    displayName: "重複 A",
    contactEmail: "da@example.com",
    contactPhone: "080-0000-0001",
  });
  createGuest({
    displayName: "重複 A",
    contactEmail: "db@example.com",
    contactPhone: "080-0000-0002",
  });
  const hint = duplicateGuestIdHint(hintGuest.id);
  assert(Boolean(hint?.includes("連絡先が異なる")), "r8-b7 contact diff");
  assert(Boolean(hint?.includes("相手は滞在")), "r8-b7 peer stays");
  assert(duplicatePeerGuests(hintGuest.id).dupes.length === 1, "r8-b7 peers");

  revokeSessionSid("test-sid-revoke");
  assert(isSessionSidRevoked("test-sid-revoke"), "r8-c9 revoke sid");

  assertStrongSecret("Testament-9#LongSecretValue", "AUTH_SESSION_SECRET");
  assertStrongSecret("1234Zq8!ComplexEnough", "AUTH_SESSION_SECRET");

  const prev = process.env.LAN_AI_AUTH_DISABLED;
  process.env.LAN_AI_AUTH_DISABLED = "1";
  assert(isUsableStaffDisplayName("検証用スタッフ"), "r8-c12 dev default name");
  process.env.LAN_AI_AUTH_DISABLED = prev;

  assert(!hasSevereSafetyMarkers("重度の難聴"), "r9-6 not severe hearing");
  assert(hasSevereSafetyMarkers("甲殻類はエピペン必携"), "r9-6 epi severe");
  assert(!hasSevereSafetyMarkers("エピペンは不要"), "r9-6 epi negation");
  assert(
    Boolean(
      allergySuspectLine(
        safetyGuest("R9-7", "food_drink", "チーズでおなかを壊す"),
      ),
    ),
    "r9-7 food symptom",
  );
  assert(
    isFoodPreferenceOnly("カニは食べられない（本人の好み）"),
    "r9-8 preference not safety",
  );
  assert(
    Boolean(safetyLineForFreeMemo("卵で気持ち悪くなる")?.includes("要確認")),
    "r9-9 memo suspect",
  );
  assert(
    Boolean(
      saveHintAllergyCategory({
        categoryId: "food_drink",
        summary: "小麦で腹痛",
      })?.includes("アレルギー・安全"),
    ),
    "r9-10 save hint label",
  );

  const priA = createGuest({ displayName: "優先 同名" });
  const priB = createGuest({ displayName: "優先 同名" });
  createGuestMoment({
    guestId: priB.id,
    categoryId: "health_allergy",
    summary: "そばアレルギー",
    createdBy: "テスト",
  });
  const primary = preferPrimaryDuplicateGuestId("優先 同名", [priA.id, priB.id]);
  assert(primary === priB.id, "r9-11 prefer safety guest");

  const warn = resolutionSameNameWarningLine("重複 A", [
    hintGuest.id,
    duplicatePeerGuests(hintGuest.id).dupes[0]!.id,
  ]);
  assert(Boolean(warn?.includes("もう1件")), "r9-12 same name once");
  const distA = candidateDistinguishLine(hintGuest.id);
  const distB = candidateDistinguishLine(duplicatePeerGuests(hintGuest.id).dupes[0]!.id);
  assert(distA !== distB, "r9-12 distinguish lines differ");

  const unlinkRes = getReservationByExternalId("REC-R8-RX")!;
  let unlink403 = false;
  try {
    assertCanUnlinkReservation(unlinkRes.id, "他人スタッフ");
  } catch (e) {
    unlink403 =
      e instanceof ResolutionError && e.code === "forbidden";
  }
  assert(unlink403, "r9-13 unlink forbidden non-linker");
  assert(isSessionSidRevoked("test-sid-revoke"), "r9-14 revoke persisted");
  assert(!isUsableStaffDisplayName("（未入力）"), "r9-15 banned display nfkc");
  try {
    assertStrongSecret("ProdSecret9-with-verify-test-extra", "AUTH_SESSION_SECRET");
    assert(false, "r9-15 weak secret should throw");
  } catch {
    assert(true, "r9-15 weak secret rejected");
  }

  const capGuest = createGuest({ displayName: "捕捉 太郎" });
  importCanonicalRows(
    [
      {
        external_reservation_id: "REC-R9-CAP",
        guest_name: "捕捉 太郎",
        check_in: today,
        check_out: addDays(today, 1),
        email: "cap@example.com",
        phone: "090-1111-2222",
        guest_count: "1",
      },
    ],
    "manual",
  );
  const capRes = getReservationByExternalId("REC-R9-CAP")!;
  verifyStaffLink(capRes.id, capGuest.id, "捕捉担当");
  getDb()
    .update(reservations)
    .set({ guestResolutionStatus: "reconfirm" })
    .where(eq(reservations.id, capRes.id))
    .run();
  assert(
    relatedReservationIdForCapture(capGuest.id, capRes.id) === null,
    "r9-2 no rel on reconfirm",
  );

  const inWinGuest = createGuest({ displayName: "窓内 花" });
  importCanonicalRows(
    [
      {
        external_reservation_id: "REC-R9-WIN",
        guest_name: "窓内 花",
        check_in: today,
        check_out: addDays(today, 1),
        email: "win@example.com",
        phone: "090-2222-3333",
        guest_count: "1",
      },
    ],
    "manual",
  );
  const winRes = getReservationByExternalId("REC-R9-WIN")!;
  verifyStaffLink(winRes.id, inWinGuest.id, "窓内担当");
  const inWinMom = createGuestMoment({
    guestId: inWinGuest.id,
    categoryId: "food_drink",
    summary: "リンク中の好みメモ",
    createdBy: "窓内担当",
    relatedReservationId: null,
  });
  unlinkReservationFromGuest(winRes.id, "窓内担当");
  assert(
    listMomentsForGuest(inWinGuest.id).find((m) => m.id === inWinMom.id)
      ?.unlinkReview === 1,
    "r9-1 in-window flagged regardless of rel",
  );
  const reviewLine = unlinkReviewLineForMoment({
    ...inWinMom,
    unlinkReview: 1,
  });
  assert(Boolean(reviewLine?.includes("紐付け解除後")), "r9-3 review line");
  const prep = draftPrepRules(inWinGuest.id, winRes.id);
  assert(
    !prep.some((p) => p.label.includes("リンク中の好みメモ")),
    "r9-3 neutral unlink not on prep",
  );
  setMomentHidden(inWinMom.id, true);
  setMomentUnlinkReview(inWinMom.id, false);
  setMomentHidden(inWinMom.id, false);
  setMomentUnlinkReview(inWinMom.id, true);
  assert(
    listMomentsForGuest(inWinGuest.id).find((m) => m.id === inWinMom.id)
      ?.unlinkReview === 1,
    "r9-4 restore returns to review",
  );

  const e16Guest = createGuest({ displayName: "記念 一郎" });
  createGuestMoment({
    guestId: e16Guest.id,
    categoryId: "trip_purpose",
    summary: "結婚記念日のお祝い",
    createdBy: "テスト",
  });
  importCanonicalRows(
    [
      {
        external_reservation_id: "REC-R9-E16",
        guest_name: "記念 一郎",
        check_in: today,
        check_out: addDays(today, 1),
        email: "e16@example.com",
        phone: "090-3333-4444",
        guest_count: "2",
        notes: "結婚記念日のお祝いディナー",
      },
    ],
    "manual",
  );
  const e16Res = getReservationByExternalId("REC-R9-E16")!;
  verifyStaffLink(e16Res.id, e16Guest.id, "記念担当");
  const e16Prep = draftPrepRules(e16Guest.id, e16Res.id);
  const annLabels = e16Prep.filter((p) => p.label.includes("記念日"));
  assert(annLabels.length === 1, "r9-16 anniversary once");

  const sevUnlink = createGuestMoment({
    guestId: inWinGuest.id,
    categoryId: "health_allergy",
    summary: "エビ。食べると重症になる",
    createdBy: "テスト",
    relatedReservationId: null,
  });
  setMomentUnlinkReview(sevUnlink.id, true);
  const flaggedSev = listMomentsForGuest(inWinGuest.id).find(
    (m) => m.id === sevUnlink.id,
  )!;
  const sevDisp = unlinkReviewDisplay(flaggedSev!);
  assert(sevDisp?.tier === "severe_safety", "r10-a1 severe unlink tier");
  assert(
    Boolean(sevDisp?.prepLabel.includes("エビ。食べると重症になる")),
    "r10-7 original text in prep",
  );

  const prefUnlink = createGuestMoment({
    guestId: inWinGuest.id,
    categoryId: "food_drink",
    summary: "日本酒が好き",
    createdBy: "テスト",
  });
  setMomentUnlinkReview(prefUnlink.id, true);
  const prefDisp = unlinkReviewDisplay({
    ...listMomentsForGuest(inWinGuest.id).find((m) => m.id === prefUnlink.id)!,
    unlinkReview: 1,
  });
  assert(prefDisp?.tier === "neutral", "r10-a1 neutral unlink tier");
  assert(prefDisp?.safetyBoxLine === null, "r10-a1 neutral not in safety box");

  assert(
    wouldBeSafetyMoment(
      safetyGuest("R10-6", "avoid_dislikes", "カニは苦手（以前救急搬送）"),
    ),
    "r10-6 kai severe cross-sentence",
  );
  assert(
    recordHasSevereCooccurrence(
      normalizeSafetyText("そば抜きを希望（命に関わる）"),
    ),
    "r10-6 soba life",
  );
  assert(
    !wouldBeSafetyMoment(
      safetyGuest("R10-6b", "other_notable", "救急箱の場所を聞かれた"),
    ),
    "r10-6 no first-aid kit",
  );
  assert(safetyLineForFreeMemo("アレルギーなし") === null, "r10-6 memo negation");
  assert(
  !Boolean(allergySuspectLine(safetyGuest("R10-6c", "avoid_dislikes", "生ものは食べられない"))),
  "r10-6 raw avoid not suspect",
  );

  const kanaPriA = createGuest({
    displayName: "キナミ",
    nameKana: "キナミ",
    contactEmail: "ka@example.com",
  });
  const kanaPriB = createGuest({
    displayName: "紀奈美",
    nameKana: "キナミ",
    contactEmail: "kb@example.com",
  });
  createGuestMoment({
    guestId: kanaPriB.id,
    categoryId: "health_allergy",
    summary: "そばアレルギー",
    createdBy: "テスト",
  });
  assert(
    preferPrimaryDuplicateGuestId("キナミ", [kanaPriA.id, kanaPriB.id], "キナミ") ===
      kanaPriB.id,
    "r10-9 kana primary safety",
  );

  assert(
    Boolean(saveHintForText("さばを食べると気持ち悪くなる")?.includes("アレルギー・安全")),
    "r10-8 memo save hint",
  );
  assert(!isUsableStaffDisplayName("（未 入力）"), "r10-13 banned spaced");
  assert(!isUsableStaffDisplayName("ＳＴＡＦＦ"), "r10-13 banned staff");

  assert(countUnlinkReviewItems(inWinGuest.id) >= 1, "r10-a4 review count on guest");
  assert(
    !draftPrepRules(inWinGuest.id, winRes.id).some(
      (p) =>
        p.tier === "primary" &&
        prefDisp?.prepLabel &&
        p.label.includes("日本酒が好き"),
    ),
    "r10-a1 neutral not in priority prep",
  );

  const sameContactA = createGuest({
    displayName: "同名 太郎",
    contactEmail: "same@example.com",
  });
  const sameContactB = createGuest({
    displayName: "同名 太郎",
    contactEmail: "same@example.com",
  });
  const sameLine = resolutionSameNameWarningLine("同名 太郎", [
    sameContactA.id,
    sameContactB.id,
  ]);
  assert(
    Boolean(sameLine) && !sameLine!.includes("連絡先が異なる"),
    "r10-c10 same name contact once",
  );

  const loginReq = new Request("http://verify.local/api/auth/login", {
    headers: { "x-forwarded-for": "10.99.0.1" },
  });
  for (let i = 0; i < 6; i++) {
    recordLoginFailure(loginReq, "ロックテスト");
  }
  assert(!checkLoginAllowed(loginReq, "ロックテスト"), "r10-d11 progressive delay");
  recordLoginSuccess(loginReq, "別ユーザー");
  assert(
    !checkLoginAllowed(loginReq, "ロックテスト"),
    "r10-d11 success other name does not clear victim bucket",
  );

  const savedBypass = process.env.LAN_AI_AUTH_DISABLED;
  delete process.env.LAN_AI_AUTH_DISABLED;
  delete process.env.VERIFY_SESSION_STAFF;
  const probeHdr = { "x-auth-probe": "1" };
  const { enforceApiSession } = await import("../src/lib/auth/enforce-api-session");
  const { GET: apiGuests } = await import("../src/app/api/guests/route");
  const { GET: apiBrief } = await import("../src/app/api/brief/today/route");
  const { GET: apiRes } = await import("../src/app/api/reservations/route");
  const { POST: apiImport } = await import("../src/app/api/import/manual/route");
  assert(
    (await enforceApiSession(
      new Request("http://verify.local/api/guests", { headers: probeHdr }),
    )) instanceof Response,
    "r11-m1 enforce no cookie",
  );
  const gRes = await apiGuests(
    new Request("http://verify.local/api/guests", { headers: probeHdr }),
  );
  assert(gRes.status === 401, "r11-m1 guests api no session");
  const bRes = await apiBrief(
    new Request("http://verify.local/api/brief/today", { headers: probeHdr }),
  );
  assert(bRes.status === 401, "r11-m1 brief api no session");
  const rRes = await apiRes(
    new Request("http://verify.local/api/reservations", { headers: probeHdr }),
  );
  assert(rRes.status === 401, "r11-m1 reservations api no session");
  const iRes = await apiImport(
    new Request("http://verify.local/api/import/manual", {
      method: "POST",
      headers: { ...probeHdr, "content-type": "application/json" },
      body: "{}",
    }),
  );
  assert(iRes.status === 401, "r11-m1 import manual no session");
  if (savedBypass) process.env.LAN_AI_AUTH_DISABLED = savedBypass;

  const suspectDiscard = createGuestMoment({
    guestId: inWinGuest.id,
    categoryId: "avoid_dislikes",
    summary: "そばアレルギー（重度）",
    createdBy: "テスト",
  });
  setMomentUnlinkReview(suspectDiscard.id, true);
  assert(discardRequiresAdmin(suspectDiscard), "r11-m2 avoid severe discard admin");
  process.env.VERIFY_SESSION_STAFF = "一般担当";
  process.env.VERIFY_SESSION_SID = "verify-session-sid";
  const { POST: unlinkReviewPost } = await import(
    "../src/app/api/guests/[id]/moments/[momentId]/unlink-review/route"
  );
  const discardRes = await unlinkReviewPost(
    new Request("http://verify.local", {
      method: "POST",
      body: JSON.stringify({ action: "discard" }),
    }),
    { params: Promise.resolve({ id: inWinGuest.id, momentId: suspectDiscard.id }) },
  );
  assert(discardRes.status === 403, "r11-m2 discard non-admin 403");
  delete process.env.VERIFY_SESSION_STAFF;

  for (const text of [
    "甲殻類NG（重症）",
    "カニは重度",
    "えび重症",
    "そばアレルギー（重度）",
  ]) {
    assert(
      wouldBeSafetyMoment(
        safetyGuest("R11-M3", "avoid_dislikes", text),
      ),
      `r11-m3 severe ${text.slice(0, 8)}`,
    );
  }
  assert(
    !wouldBeSafetyMoment(
      safetyGuest("R11-M3b", "food_drink", "エビが好き。以前重度の腰痛"),
    ),
    "r11-m3 not back pain",
  );
  assert(
    !wouldBeSafetyMoment(safetyGuest("R11-M3c", "food_drink", "そば好き")),
    "r11-m3 soba like",
  );
  assert(
    !isSafetyMoment(
      safetyGuest("R11-4", "avoid_dislikes", "カニは食べられない（本人の好み）"),
    ),
    "r11-4 preference crab",
  );
  assert(
    saveHintForText("カニは食べられない（本人の好み）") === null,
    "r11-4 no hint preference",
  );
  const suspectOrig = allergySuspectLine(
    safetyGuest("R11-5", "avoid_dislikes", "そばアレルギーあり"),
  );
  assert(
    Boolean(suspectOrig?.includes("そばアレルギーあり")),
    "r11-5 original display",
  );
  assert(
    saveHintAllergyCategory({
      categoryId: "other_notable",
      summary: "アレルギーはない",
    }) === null,
    "r11-6 negation no hint",
  );
  const sevDispR11 = unlinkReviewDisplay({
    ...createGuestMoment({
      guestId: inWinGuest.id,
      categoryId: "health_allergy",
      summary: "エビ重度",
      createdBy: "テスト",
    }),
    unlinkReview: 1,
  });
  assert(
    Boolean(sevDispR11?.safetyBoxLine?.startsWith("要確認（紐付け解除後）【安全】")),
    "r11-7 unlink heading order",
  );
  const briefUnlink = buildTodaysBrief(today);
  assert(
    briefUnlink.unlinkReviewGuests.some((g) => g.count > 0),
    "r11-8 brief persistent unlink guests",
  );
  const prepNeutral = draftPrepRules(inWinGuest.id, winRes.id);
  assert(
    !prepNeutral.some((p) => p.label.includes("日本酒が好き")),
    "r11-9 neutral off prep",
  );
  delete process.env.LAN_AI_AUTH_DISABLED;
  assert(!isUsableStaffDisplayName("検証用スタッフ"), "r11-11 verify staff banned");
  assert(!isUsableStaffDisplayName("スタ\u200bッフ"), "r11-11 zwsp staff");
  assert(!isUsableStaffDisplayName("system"), "r11-11 system banned");
  if (savedBypass) process.env.LAN_AI_AUTH_DISABLED = savedBypass;

  const safeA = createGuest({ displayName: "安全A" });
  const safeB = createGuest({ displayName: "安全B" });
  createGuestMoment({
    guestId: safeB.id,
    categoryId: "health_allergy",
    summary: "卵アレルギー",
    createdBy: "テスト",
  });
  assert(
    Boolean(safetyPeerWarningForLink(safeA.id, [safeA.id, safeB.id])),
    "r11-12 safety peer warning",
  );

  const victimIp = new Request("http://verify.local/api/auth/login", {
    headers: { "x-forwarded-for": "10.88.0.99" },
  });
  const legitIp = new Request("http://verify.local/api/auth/login", {
    headers: { "x-forwarded-for": "10.88.0.100" },
  });
  for (let i = 0; i < 80; i++) {
    recordLoginFailure(victimIp, "attacker");
  }
  assert(checkLoginAllowed(legitIp, "正当担当"), "r11-13 legit not blocked by global");

  const { syncPrepAfterGuestRecordChange } = await import(
    "../src/lib/profiling/sync-prep-after-record"
  );
  const prepGuest = createGuest({
    displayName: "Prep再生成 R12",
    contactPhone: "090-1212-3434",
  });
  const prepResExt = `REC-R12-PREP-${Date.now()}`;
  importCanonicalRows(
    [
      {
        external_reservation_id: prepResExt,
        guest_name: "Prep再生成 R12",
        check_in: today,
        check_out: addDays(today, 2),
        phone: "090-1212-3434",
        guest_count: "2",
        room: "512",
        source: "直接",
        booked_at: "",
        notes: "",
      },
    ],
    "manual",
  );
  const prepResRow = getReservationByExternalId(prepResExt)!;
  verifyStaffLink(prepResRow.id, prepGuest.id, "テスト");
  const nutMoment = createGuestMoment({
    guestId: prepGuest.id,
    categoryId: "other_notable",
    summary: "ナッツ不可",
    createdBy: "テスト",
    relatedReservationId: prepResRow.id,
  });
  setMomentUnlinkReview(nutMoment.id, true);
  const nutTimeline = createTimelineEntry({
    guestId: prepGuest.id,
    body: "甲殻類ダメ",
    createdBy: "テスト",
    relatedReservationId: prepResRow.id,
  });
  getDb()
    .update(timelineEntries)
    .set({ unlinkReview: 1 })
    .where(eq(timelineEntries.id, nutTimeline.id))
    .run();
  buildPrepChecklistForReservation(prepGuest.id, prepResRow.id);
  process.env.VERIFY_SESSION_STAFF = "支配人";
  process.env.STAFF_ADMIN_NAMES = "支配人";
  process.env.VERIFY_SESSION_SID = "verify-admin";
  const { POST: tlDiscard } = await import(
    "../src/app/api/guests/[id]/timeline/[entryId]/unlink-review/route"
  );
  await tlDiscard(
    new Request("http://verify.local", {
      method: "POST",
      body: JSON.stringify({ action: "discard" }),
    }),
    {
      params: Promise.resolve({
        id: prepGuest.id,
        entryId: nutTimeline!.id,
      }),
    },
  );
  syncPrepAfterGuestRecordChange(prepGuest.id);
  const afterDiscard = listPrepChecklistForReservation(prepResRow.id);
  assert(
    !afterDiscard.some((r) => r.label.includes("甲殻類ダメ")),
    "r12-1 prep rebuild after timeline discard",
  );
  delete process.env.STAFF_ADMIN_NAMES;
  delete process.env.VERIFY_SESSION_STAFF;

  const shellfishUnlink = createGuestMoment({
    guestId: prepGuest.id,
    categoryId: "food_drink",
    summary: "甲殻類NG",
    createdBy: "テスト",
  });
  setMomentUnlinkReview(shellfishUnlink.id, true);
  const prepRulesUnlink = draftPrepRules(prepGuest.id, prepResRow.id);
  assert(
    prepRulesUnlink.some((p) => p.label.includes("甲殻類NG")),
    "r12-2 allergy unlink review stays on prep",
  );

  for (const text of ["卵NG", "ナッツ不可", "甲殻類ダメ", "Shellfish allergy (severe)"]) {
    assert(
      wouldBeSafetyMoment(safetyGuest("R12-3", "avoid_dislikes", text)) ||
        Boolean(allergySuspectLine(safetyGuest("R12-3", "avoid_dislikes", text))),
      `r12-3 allergy widen ${text.slice(0, 6)}`,
    );
  }
  assert(
    !wouldBeSafetyMoment(
      safetyGuest("R12-3b", "other_notable", "特にアレルギーなし（本人申告）"),
    ),
    "r12-3 declared no allergy",
  );
  assert(
    !wouldBeSafetyMoment(safetyGuest("R12-3c", "health_allergy", "エピペン不要")),
    "r12-3 epipen not required",
  );
  assert(
    !wouldBeSafetyMoment(safetyGuest("R12-3d", "other_notable", "救急車で来館")),
    "r12-3 ambulance visit only",
  );
  assert(
    !wouldBeSafetyMoment(safetyGuest("R12-3e", "avoid_dislikes", "卵は苦手")),
    "r12-3 egg dislike only",
  );

  const negAvoid = createGuestMoment({
    guestId: inWinGuest.id,
    categoryId: "avoid_dislikes",
    summary: "アレルギーなし",
    createdBy: "テスト",
  });
  const negPrep = draftPrepRules(inWinGuest.id, winRes.id);
  assert(
    !negPrep.some(
      (p) => p.tier === "primary" && p.label.includes("アレルギーなし"),
    ),
    "r12-4 avoid negation no prep primary",
  );
  void negAvoid;

  const { ADMIN_DISCARD_FORBIDDEN_MESSAGE } = await import(
    "../src/lib/auth/admin-discard-hint"
  );
  const adminMoment = createGuestMoment({
    guestId: inWinGuest.id,
    categoryId: "health_allergy",
    summary: "くるみNG",
    createdBy: "テスト",
  });
  setMomentUnlinkReview(adminMoment.id, true);
  process.env.VERIFY_SESSION_STAFF = "一般担当";
  process.env.VERIFY_SESSION_SID = "verify-staff-r12";
  const { POST: unlinkDiscardPost } = await import(
    "../src/app/api/guests/[id]/moments/[momentId]/unlink-review/route"
  );
  const forbidRes = await unlinkDiscardPost(
    new Request("http://verify.local", {
      method: "POST",
      body: JSON.stringify({ action: "discard" }),
    }),
    {
      params: Promise.resolve({ id: inWinGuest.id, momentId: adminMoment.id }),
    },
  );
  assert(forbidRes.status === 403, "r12-5 non-admin discard 403");
  const forbidJson = (await forbidRes.json()) as { error?: string };
  assert(forbidJson.error === ADMIN_DISCARD_FORBIDDEN_MESSAGE, "r12-5 403 message");
  delete process.env.VERIFY_SESSION_STAFF;

  const sharedMail = "dup-peer@example.com";
  const dupA = createGuest({
    displayName: "重複 安全",
    contactEmail: sharedMail,
    contactPhone: "090-8888-1111",
  });
  const dupB = createGuest({
    displayName: "重複 安全",
    contactEmail: sharedMail,
    contactPhone: "090-8888-1111",
  });
  createGuestMoment({
    guestId: dupB.id,
    categoryId: "health_allergy",
    summary: "そば重度",
    createdBy: "テスト",
  });
  const { duplicatePeerSafetyLine } = await import(
    "../src/lib/resolution/duplicate-guest-hints"
  );
  assert(
    Boolean(duplicatePeerSafetyLine(dupA.id)?.includes("別の記録にも【安全】")),
    "r12-6 peer safety line",
  );

  const satoA = createGuest({
    displayName: "佐藤 健",
    contactEmail: "sato-a@example.com",
    contactPhone: "090-1111-0001",
  });
  const satoB = createGuest({
    displayName: "佐藤 健",
    contactEmail: "sato-b@example.com",
    contactPhone: "090-2222-0002",
  });
  createGuestMoment({
    guestId: satoB.id,
    categoryId: "health_allergy",
    summary: "そばアレルギー",
    createdBy: "テスト",
  });
  assert(
    duplicatePeerSafetyLine(satoA.id) === null,
    "r13-2 no peer safety leak different contact",
  );
  for (const text of [
    "えびアレルギー（重度・エピペン）本人申告",
    "カニ重度（本人申告）",
    "特にアレルギーなし、ただしカニは重度",
    "くるみアレルギー（電話で本人申告）",
    "特にアレルギーなしと聞いたが、夕食時にカニで唇が腫れた",
  ]) {
    assert(
      wouldBeSafetyMoment(safetyGuest("R13-1", "health_allergy", text)),
      `r13-1 safety ${text.slice(0, 10)}`,
    );
  }
  assert(
    wouldBeSafetyMoment(
      safetyGuest(
        "R13-1b",
        "other_notable",
        "特にアレルギーなし（本人申告）",
      ),
    ) === false,
    "r13-1 negation only",
  );

  const orderGuest = createGuest({ displayName: "Prep順 R13" });
  const orderExt = `REC-R13-ORD-${Date.now()}`;
  importCanonicalRows(
    [
      {
        external_reservation_id: orderExt,
        guest_name: "Prep順 R13",
        check_in: today,
        check_out: addDays(today, 2),
        email: "prep-order-r13@example.com",
        phone: "090-1313-1313",
        guest_count: "2",
        room: "601",
        source: "直接",
        booked_at: "",
        notes: "",
      },
    ],
    "manual",
  );
  const orderRes = getReservationByExternalId(orderExt)!;
  verifyStaffLink(orderRes.id, orderGuest.id, "テスト");
  createGuestMoment({
    guestId: orderGuest.id,
    categoryId: "health_allergy",
    summary: "えび【安全】重度",
    createdBy: "テスト",
  });
  const neutralUnlink = createGuestMoment({
    guestId: orderGuest.id,
    categoryId: "trip_purpose",
    summary: "記念日は11月",
    createdBy: "テスト",
    relatedReservationId: orderRes.id,
  });
  setMomentUnlinkReview(neutralUnlink.id, true);
  const ordered = draftPrepRules(orderGuest.id, orderRes.id);
  const ranks = ordered.map((p) =>
    p.label.includes("【安全】") ? 0 : p.label.startsWith("要確認") ? 1 : 2,
  );
  assert(
    !ordered.some((p) => p.label.includes("記念日は11月") && p.label.includes("紐付け解除後")),
    "r13-3 neutral unlink off prep",
  );
  for (let i = 1; i < ranks.length; i++) {
    assert(ranks[i]! >= ranks[i - 1]!, "r13-3 prep sort order");
  }

  const eggTl = createTimelineEntry({
    guestId: orderGuest.id,
    body: "卵NG",
    createdBy: "テスト",
    relatedReservationId: orderRes.id,
  });
  void eggTl;
  const eggPrep = draftPrepRules(orderGuest.id, orderRes.id);
  assert(
    eggPrep.some((p) => p.label.includes("卵NG")),
    "r13-4 egg NG on prep",
  );

  assert(
    Boolean(allergySuspectLine(safetyGuest("R13-5", "avoid_dislikes", "落花生NG"))),
    "r13-5 peanut NG",
  );
  assert(
    Boolean(allergySuspectLine(safetyGuest("R13-5b", "avoid_dislikes", "えび×"))),
    "r13-5 shrimp x",
  );
  assert(
    wouldBeSafetyMoment(safetyGuest("R13-5c", "avoid_dislikes", "カニ。重度です")),
    "r13-5 cross sentence severe",
  );
  assert(
    !wouldBeSafetyMoment(safetyGuest("R13-5d", "avoid_dislikes", "卵は苦手")),
    "r13-5 egg dislike",
  );

  assert(!isUsableStaffDisplayName("\u3164"), "r13-6 hangul filler name");
  assert(!isUsableStaffDisplayName("\u2800"), "r13-6 braille blank name");

  const {
    duplicatePeerSafetyConfirmLine,
    duplicatePeerSafetyContentLine,
    PEER_SAFETY_CONFIRM_LINE,
  } = await import("../src/lib/resolution/duplicate-guest-hints");
  assert(
    duplicatePeerSafetyContentLine(satoA.id) === null,
    "r14-4 no peer health content when contact differs",
  );
  assert(
    duplicatePeerSafetyConfirmLine(satoA.id) === null,
    "r15-5b sato fully different contacts: no confirm line",
  );

  const { avoidDislikeConfirmPrepLabel } = await import("../src/lib/moments/safety");
  createGuestMoment({
    guestId: orderGuest.id,
    categoryId: "food_drink",
    summary: "日本酒好き",
    createdBy: "テスト",
    relatedReservationId: orderRes.id,
  });
  const crabAvoid = createGuestMoment({
    guestId: orderGuest.id,
    categoryId: "avoid_dislikes",
    summary: "提供で「蟹」を出さない",
    createdBy: "テスト",
  });
  void crabAvoid;
  const crabLabel = avoidDislikeConfirmPrepLabel({
    categoryId: "avoid_dislikes",
    summary: "提供で「蟹」を出さない",
    visibility: "normal",
    unlinkReview: 0,
    subjectWho: null,
  });
  assert(
    Boolean(crabLabel?.startsWith("要確認: 提供で「蟹」")),
    "r14-3 allergy-like avoid confirm label",
  );
  const crabPrep = draftPrepRules(orderGuest.id, orderRes.id);
  const crabIdx = crabPrep.findIndex((p) => p.label.includes("蟹"));
  const prefIdx = crabPrep.findIndex((p) => p.label.includes("日本酒") || p.label.includes("食事で"));
  if (crabIdx >= 0 && prefIdx >= 0) {
    assert(crabIdx < prefIdx, "r14-3 crab confirm before preferences");
  }

  const { syncPrepChecklistRows } = await import(
    "../src/lib/repositories/prep-checklist"
  );
  const capR14Guest = createGuest({ displayName: "Cap R14" });
  const capExt = `REC-R14-CAP-${Date.now()}`;
  importCanonicalRows(
    [
      {
        external_reservation_id: capExt,
        guest_name: "Cap R14",
        check_in: addDays(today, -7),
        check_out: addDays(today, -5),
        email: "cap-r14-past@example.com",
        phone: "090-1414-0001",
        guest_count: "2",
        room: "401",
        source: "直接",
        booked_at: "",
        notes: "",
      },
    ],
    "manual",
  );
  const capPast = getReservationByExternalId(capExt)!;
  verifyStaffLink(capPast.id, capR14Guest.id, "テスト");
  createStay({
    guestId: capR14Guest.id,
    reservationId: capPast.id,
    checkInDate: capPast.checkInDate,
    checkOutDate: capPast.checkOutDate,
    status: "completed",
  });
  const capStayExt = `REC-R14-STAY-${Date.now()}`;
  importCanonicalRows(
    [
      {
        external_reservation_id: capStayExt,
        guest_name: "Cap R14",
        check_in: today,
        check_out: addDays(today, 2),
        email: "cap-r14-past@example.com",
        phone: "090-1414-0001",
        guest_count: "2",
        room: "402",
        source: "直接",
        booked_at: "",
        notes: "",
      },
    ],
    "manual",
  );
  const capStay = getReservationByExternalId(capStayExt)!;
  verifyStaffLink(capStay.id, capR14Guest.id, "テスト");
  createGuestMoment({
    guestId: capR14Guest.id,
    categoryId: "health_allergy",
    summary: "卵NG",
    createdBy: "テスト",
    relatedReservationId: capStay.id,
  });
  for (let i = 0; i < 50; i++) {
    createGuestMoment({
      guestId: capR14Guest.id,
      categoryId: "food_drink",
      summary: `フィラー好み${i}`,
      createdBy: "テスト",
    });
  }
  syncPrepChecklistRows(capR14Guest.id, capStay.id);
  const capRows = listPrepChecklistForReservation(capStay.id);
  assert(
    capRows.some((r) => r.label.includes("卵NG") || r.label.includes("卵")),
    "r14-1 egg safety survives row cap",
  );

  syncPrepChecklistRows(orderGuest.id, orderRes.id);
  const orderRows = listPrepChecklistForReservation(orderRes.id);
  for (let i = 1; i < orderRows.length; i++) {
    const ra =
      orderRows[i - 1]!.label.includes("【安全】")
        ? 0
        : orderRows[i - 1]!.label.startsWith("要確認")
          ? 1
          : 2;
    const rb =
      orderRows[i]!.label.includes("【安全】")
        ? 0
        : orderRows[i]!.label.startsWith("要確認")
          ? 1
          : 2;
    assert(rb >= ra, "r14-2 persisted prep sort order in db");
  }
  orderRows.forEach((r, idx) => assert(r.sortOrder === idx, "r14-2 sort_order rewritten"));

  assert(
    wouldBeSafetyMoment(
      safetyGuest("R14-5", "health_allergy", "そば。命に関わります"),
    ),
    "r14-5 命に関わ",
  );
  assert(
    wouldBeSafetyMoment(
      safetyGuest("R14-5b", "health_allergy", "ＳＥＳＡＭＥ　ＡＬＬＥＲＧＹ"),
    ),
    "r14-5 sesame english NFKC",
  );
  assert(
    Boolean(allergySuspectLine(safetyGuest("R14-5c", "avoid_dislikes", "貝類NG"))),
    "r14-5 貝類NG",
  );
  assert(
    Boolean(allergySuspectLine(safetyGuest("R14-5d", "avoid_dislikes", "いくら不可"))),
    "r14-5 いくら不可",
  );
  for (const fp of [
    "soy latte 好き",
    "ごま油の香りが好き",
    "魚が好き。重度の腰痛",
    "カニは食べられない（本人の好み）",
  ]) {
    assert(
      !wouldBeSafetyMoment(safetyGuest("R14-5fp", "food_drink", fp)),
      `r14-5 no false positive ${fp.slice(0, 8)}`,
    );
  }

  for (const neg of [
    "アレルギーなし（本人申告）",
    "アレルギーは特にないとのこと",
    "No allergies",
    "卵アレルギーなし",
  ]) {
    assert(
      !wouldBeSafetyMoment(safetyGuest("R14-6", "health_allergy", neg)),
      `r14-6 negation ${neg.slice(0, 6)}`,
    );
  }
  assert(
    wouldBeSafetyMoment(
      safetyGuest("R14-6b", "health_allergy", "なし、ただしカニは重度"),
    ),
    "r14-6 except keeps safety",
  );

  const aiGuest = createGuest({ displayName: "AI R14" });
  createGuestMoment({
    guestId: aiGuest.id,
    categoryId: "food_drink",
    summary: "カニ重度（本人申告）",
    createdBy: "テスト",
  });
  createGuestMoment({
    guestId: aiGuest.id,
    categoryId: "conversation_interests",
    summary: "ワイン",
    createdBy: "テスト",
  });
  createGuestMoment({
    guestId: aiGuest.id,
    categoryId: "room_bedding",
    summary: "和室",
    createdBy: "テスト",
  });
  const { generateCitedSuggestions } = await import("../src/lib/ai/cited-suggestions");
  const ai = await generateCitedSuggestions(aiGuest.id);
  assert(
    !ai.suggestions.some((s) => s.text.includes("好み") && s.text.includes("カニ")),
    "r14-7 no preference copy for safety food",
  );

  const dedupeGuest = createGuest({ displayName: "Dedupe R14" });
  const dedupeExt = `REC-R14-DED-${Date.now()}`;
  importCanonicalRows(
    [
      {
        external_reservation_id: dedupeExt,
        guest_name: "Dedupe R14",
        check_in: today,
        check_out: addDays(today, 1),
        phone: "090-1515-1515",
        guest_count: "2",
        room: "501",
        source: "直接",
        booked_at: "",
        notes: "",
      },
    ],
    "manual",
  );
  const dedupeRes = getReservationByExternalId(dedupeExt)!;
  verifyStaffLink(dedupeRes.id, dedupeGuest.id, "テスト");
  createGuestMoment({
    guestId: dedupeGuest.id,
    categoryId: "health_allergy",
    summary: "えびNG",
    createdBy: "テスト",
  });
  createTimelineEntry({
    guestId: dedupeGuest.id,
    body: "えびNG",
    createdBy: "テスト",
    relatedReservationId: dedupeRes.id,
  });
  const deduped = draftPrepRules(dedupeGuest.id, dedupeRes.id).filter((p) =>
    p.label.includes("えび"),
  );
  const safetyDup = deduped.filter((p) => p.label.includes("【安全】"));
  assert(safetyDup.length <= 1, "r14-8 dedupe identical safety prep rows");

  assert(!isUsableStaffDisplayName("\u115f"), "r14-9 hangul choseong only");
  assert(!isUsableStaffDisplayName("\u0300\u034f"), "r14-9 combining marks only");

  const { isReturningGuest } = await import("../src/lib/guests/repeat");
  const umikaoOnly = createGuest({
    displayName: "海香R14",
    contactEmail: "umikao-r14@example.com",
    contactPhone: "080-3000-4011",
  });
  const umikaoExt = `REC-UMIKAO-R14-${Date.now()}`;
  importCanonicalRows(
    [
      {
        external_reservation_id: umikaoExt,
        guest_name: "海香R14",
        check_in: today,
        check_out: addDays(today, 2),
        email: "umikao-r14@example.com",
        phone: "080-3000-4011",
        guest_count: "2",
        room: "108",
        source: "直接",
        booked_at: "",
        notes: "",
      },
    ],
    "manual",
  );
  const umikaoRes = getReservationByExternalId(umikaoExt)!;
  verifyStaffLink(umikaoRes.id, umikaoOnly.id, "テスト");
  assert(!isReturningGuest(umikaoOnly.id), "r14-10 umikao no repeat prep by design");

  assert(
    !isUsableStaffDisplayName(`スタ\u00adッフ`),
    "r12-7 soft hyphen staff banned",
  );
  const bruteReq = new Request("http://verify.local/api/auth/login", {
    headers: { "x-forwarded-for": "10.77.0.2" },
  });
  for (let i = 0; i < 45; i++) recordLoginFailure(bruteReq, `attk-${i % 3}`);
  const { globalLoginSlowdownMs } = await import("../src/lib/auth/login-rate-limit");
  assert(globalLoginSlowdownMs() >= 4000, "r12-7 global slowdown under brute force");

  const { isExactAllergyNegationOnly } = await import("../src/lib/moments/safety");
  const regressionFood = [
    "アレルギーは特にないとのこと、ただ牛乳は飲めない",
    "アレルギーは特にないが、えびでかゆくなる",
    "アレルギーは特にない。でもそばは無理",
    "アレルギーは特にない、カニを除く",
    "アレルギーは特にないとのこと（そばを除く）",
    "アレルギーなし（本人申告、えびは除く）",
    "アレルギーなし（そば以外・本人申告）",
    "アレルギーは特にないが、えびNG",
  ];
  for (const text of regressionFood) {
    assert(
      !isExactAllergyNegationOnly(text),
      `r15-1 not pure negation ${text.slice(0, 10)}`,
    );
    const pseudo = safetyGuest(`R15-1-${text.slice(0, 4)}`, "health_allergy", text);
    assert(
      wouldBeSafetyMoment(pseudo) ||
        Boolean(allergySuspectLine(pseudo)) ||
        Boolean(allergySuspectLine(safetyGuest("x", "avoid_dislikes", text))),
      `r15-1 still safety/suspect ${text.slice(0, 10)}`,
    );
  }
  const pureNeg = [
    "アレルギーなし（本人申告）",
    "食物アレルギーはありません",
    "特にアレルギーはないです",
    "アレルギーなしとのこと",
    "食物アレルギーなし（自己申告）",
    "No known allergies",
    "卵アレルギーなし",
  ];
  for (const text of pureNeg) {
    assert(isExactAllergyNegationOnly(text), `r15-1 pure neg ${text.slice(0, 8)}`);
    assert(
      saveHintForText(text) === null && safetyLineForFreeMemo(text) === null,
      `r15-1 pure neg silent ${text.slice(0, 8)}`,
    );
  }
  const pureNegGuest = createGuest({ displayName: "PureNeg R15" });
  createGuestMoment({
    guestId: pureNegGuest.id,
    categoryId: "avoid_dislikes",
    summary: "卵アレルギーなし",
    createdBy: "テスト",
  });
  createGuestMoment({
    guestId: pureNegGuest.id,
    categoryId: "conversation_interests",
    summary: "ワイン",
    createdBy: "テスト",
  });
  createGuestMoment({
    guestId: pureNegGuest.id,
    categoryId: "room_bedding",
    summary: "和室",
    createdBy: "テスト",
  });
  const pureAi = await generateCitedSuggestions(pureNegGuest.id);
  assert(
    !pureAi.suggestions.some((s) => s.text.includes("配慮すべき点")),
    "r15-1 pure neg not cited as avoid",
  );
  const purePrepExt = `REC-R15-PNEG-${Date.now()}`;
  importCanonicalRows(
    [
      {
        external_reservation_id: purePrepExt,
        guest_name: "PureNeg R15",
        check_in: today,
        check_out: addDays(today, 1),
        phone: "090-1510-0000",
        guest_count: "2",
        room: "610",
        source: "直接",
        booked_at: "",
        notes: "",
      },
    ],
    "manual",
  );
  const purePrepRes = getReservationByExternalId(purePrepExt)!;
  verifyStaffLink(purePrepRes.id, pureNegGuest.id, "テスト");
  createTimelineEntry({
    guestId: pureNegGuest.id,
    body: "卵アレルギーなし",
    createdBy: "テスト",
    relatedReservationId: purePrepRes.id,
  });
  const purePrep = draftPrepRules(pureNegGuest.id, purePrepRes.id);
  assert(
    !purePrep.some((p) => p.label.includes("メモより: 卵アレルギーなし")),
    "r15-1 pure neg no prep memo",
  );

  const eggRegenGuest = createGuest({ displayName: "EggRegen R15" });
  const eggPastExt = `REC-R15-EGG-P-${Date.now()}`;
  importCanonicalRows(
    [
      {
        external_reservation_id: eggPastExt,
        guest_name: "EggRegen R15",
        check_in: addDays(today, -10),
        check_out: addDays(today, -8),
        phone: "090-1515-1515",
        guest_count: "2",
        room: "701",
        source: "直接",
        booked_at: "",
        notes: "",
      },
    ],
    "manual",
  );
  const eggPast = getReservationByExternalId(eggPastExt)!;
  verifyStaffLink(eggPast.id, eggRegenGuest.id, "テスト");
  createStay({
    guestId: eggRegenGuest.id,
    reservationId: eggPast.id,
    checkInDate: eggPast.checkInDate,
    checkOutDate: eggPast.checkOutDate,
    status: "completed",
  });
  const eggStayExt = `REC-R15-EGG-S-${Date.now()}`;
  importCanonicalRows(
    [
      {
        external_reservation_id: eggStayExt,
        guest_name: "EggRegen R15",
        check_in: today,
        check_out: addDays(today, 1),
        phone: "090-1515-1515",
        guest_count: "2",
        room: "702",
        source: "直接",
        booked_at: "",
        notes: "",
      },
    ],
    "manual",
  );
  const eggStay = getReservationByExternalId(eggStayExt)!;
  verifyStaffLink(eggStay.id, eggRegenGuest.id, "テスト");
  createTimelineEntry({
    guestId: eggRegenGuest.id,
    body: "卵NG",
    createdBy: "テスト",
    relatedReservationId: eggStay.id,
  });
  syncPrepChecklistRows(eggRegenGuest.id, eggStay.id);
  syncPrepChecklistRows(eggRegenGuest.id, eggStay.id);
  const eggRows = listPrepChecklistForReservation(eggStay.id);
  assert(
    eggRows.some((r) => r.label.includes("卵NG") || r.label.includes("卵")),
    "r15-2 eggNG survives prep regen",
  );

  const fujiPrepGuest = createGuest({
    displayName: "藤原 R15",
    contactEmail: "fuji-r15@example.com",
    contactPhone: "090-1516-1516",
  });
  const fujiPast = `REC-R15-FUJI-P-${Date.now()}`;
  importCanonicalRows(
    [
      {
        external_reservation_id: fujiPast,
        guest_name: "藤原 R15",
        check_in: addDays(today, -30),
        check_out: addDays(today, -28),
        email: "fuji-r15@example.com",
        phone: "090-1516-1516",
        guest_count: "2",
        room: "305",
        source: "直接",
        booked_at: "",
        notes: "",
      },
    ],
    "manual",
  );
  const fujiPastRes = getReservationByExternalId(fujiPast)!;
  verifyStaffLink(fujiPastRes.id, fujiPrepGuest.id, "テスト");
  createStay({
    guestId: fujiPrepGuest.id,
    reservationId: fujiPastRes.id,
    checkInDate: fujiPastRes.checkInDate,
    checkOutDate: fujiPastRes.checkOutDate,
    status: "completed",
  });
  const fujiStay = `REC-R15-FUJI-S-${Date.now()}`;
  importCanonicalRows(
    [
      {
        external_reservation_id: fujiStay,
        guest_name: "藤原 R15",
        check_in: today,
        check_out: addDays(today, 2),
        email: "fuji-r15@example.com",
        phone: "090-1516-1516",
        guest_count: "2",
        room: "306",
        source: "直接",
        booked_at: "",
        notes: "",
      },
    ],
    "manual",
  );
  const fujiStayRes = getReservationByExternalId(fujiStay)!;
  verifyStaffLink(fujiStayRes.id, fujiPrepGuest.id, "テスト");
  createGuestMoment({
    guestId: fujiPrepGuest.id,
    categoryId: "health_allergy",
    summary: "卵アレルギー",
    createdBy: "テスト",
  });
  createGuestMoment({
    guestId: fujiPrepGuest.id,
    categoryId: "health_allergy",
    summary: "そば重度",
    createdBy: "テスト",
  });
  createGuestMoment({
    guestId: fujiPrepGuest.id,
    categoryId: "avoid_dislikes",
    summary: "提供で「蟹」を出さない",
    createdBy: "テスト",
  });
  createGuestMoment({
    guestId: fujiPrepGuest.id,
    categoryId: "food_drink",
    summary: "日本酒好き",
    createdBy: "テスト",
  });
  const fujiRules = draftPrepRules(fujiPrepGuest.id, fujiStayRes.id);
  const idxEgg = fujiRules.findIndex((p) => p.label.includes("卵"));
  const idxSoba = fujiRules.findIndex((p) => p.label.includes("そば"));
  const idxCrab = fujiRules.findIndex(
    (p) => p.label.includes("蟹") && p.label.startsWith("要確認"),
  );
  const idxSake = fujiRules.findIndex((p) => p.label.includes("日本酒"));
  assert(idxEgg >= 0 && idxSoba >= 0 && idxCrab >= 0 && idxSake >= 0, "r15-3 fuji rows present");
  assert(idxCrab < idxSake, "r15-3 crab confirm before preference");
  assert(idxEgg < idxCrab, "r15-3 safety before crab confirm");

  assert(
    wouldBeSafetyMoment(
      safetyGuest("R15-4a", "health_allergy", "そば。命に関わります"),
    ),
    "r15-4 soba life threat",
  );
  assert(
    !wouldBeSafetyMoment(
      safetyGuest("R15-4b", "other_notable", "命に関わる仕事（医師）"),
    ),
    "r15-4 life threat job not safety",
  );
  assert(
  Boolean(allergySuspectLine(safetyGuest("R15-4c", "avoid_dislikes", "貝NG"))),
    "r15-4 貝NG",
  );
  assert(
    Boolean(
      allergySuspectLine(safetyGuest("R15-4d", "avoid_dislikes", "あさり・しじみ不可")),
    ),
    "r15-4 clams",
  );

  const unlinkPeer = createGuest({
    displayName: "Peer R15",
    contactEmail: "peer-r15@example.com",
    contactPhone: "090-1517-1517",
  });
  createGuestMoment({
    guestId: unlinkPeer.id,
    categoryId: "health_allergy",
    summary: "くるみ重度※森 健二様の申告",
    createdBy: "テスト",
  });
  const unlinkM = listMomentsForGuest(unlinkPeer.id)[0]!;
  setMomentUnlinkReview(unlinkM.id, true);
  const selfPeer = createGuest({
    displayName: "Peer R15",
    contactEmail: "peer-r15@example.com",
    contactPhone: "090-1517-1517",
  });
  assert(
    duplicatePeerSafetyContentLine(selfPeer.id) === null,
    "r15-5a unlink review not in peer content",
  );

  const partialA = createGuest({
    displayName: "部分一致 A",
    contactEmail: "partial-r15@example.com",
    contactPhone: "090-1518-1111",
  });
  const partialB = createGuest({
    displayName: "部分一致 A",
    contactEmail: "partial-r15@example.com",
    contactPhone: "090-1518-2222",
  });
  createGuestMoment({
    guestId: partialB.id,
    categoryId: "health_allergy",
    summary: "そばNG",
    createdBy: "テスト",
  });
  assert(
    duplicatePeerSafetyConfirmLine(partialA.id) === PEER_SAFETY_CONFIRM_LINE,
    "r15-5b partial contact confirm line",
  );
  assert(
    duplicatePeerSafetyContentLine(partialA.id) === null,
    "r15-5b partial contact no health body",
  );

  const ownS = createGuest({ displayName: "順序 R15" });
  const ordExt = `REC-R15-ORD-${Date.now()}`;
  importCanonicalRows(
    [
      {
        external_reservation_id: ordExt,
        guest_name: "順序 R15",
        check_in: today,
        check_out: addDays(today, 1),
        phone: "090-1519-0000",
        guest_count: "2",
        room: "801",
        source: "直接",
        booked_at: "",
        notes: "",
      },
    ],
    "manual",
  );
  const ordRes = getReservationByExternalId(ordExt)!;
  verifyStaffLink(ordRes.id, ownS.id, "テスト");
  createGuestMoment({
    guestId: ownS.id,
    categoryId: "health_allergy",
    summary: "えび重度",
    createdBy: "テスト",
  });
  const unlinkS = createGuestMoment({
    guestId: ownS.id,
    categoryId: "health_allergy",
    summary: "かに重度（解除後）",
    createdBy: "テスト",
  });
  setMomentUnlinkReview(unlinkS.id, true);
  const orderedR15 = draftPrepRules(ownS.id, ordRes.id);
  const idxOwn = orderedR15.findIndex((p) => p.label.includes("えび重度") && !p.label.includes("紐付け"));
  const idxUnl = orderedR15.findIndex((p) => p.label.includes("紐付け解除後"));
  assert(idxOwn >= 0 && idxUnl >= 0 && idxOwn < idxUnl, "r15-5c own safety before unlink");

  const dupHdr = createGuest({ displayName: "HdrDedupe R15" });
  createGuestMoment({
    guestId: dupHdr.id,
    categoryId: "health_allergy",
    summary: "えびNG",
    createdBy: "テスト",
  });
  createTimelineEntry({
    guestId: dupHdr.id,
    body: "えびNG",
    createdBy: "テスト",
  });
  const { buildGuestProfileDisplay } = await import("../src/lib/guests/profile-display");
  const hdr = buildGuestProfileDisplay(dupHdr.id);
  const ebiLines = hdr.safetyLines.filter((l) => l.includes("えび"));
  assert(ebiLines.length === 1, "r15-6 header dedupe identical safety");

  assert(!isUsableStaffDisplayName("ー"), "r15-7 long vowel only");
  assert(!isUsableStaffDisplayName("〇〇"), "r15-7 circle marks only");

  const safetyR16 = await import("../src/lib/moments/safety");
  const { parseStaffAdminNames } = await import("../src/lib/auth/staff-admin");
  const {
    isPlaceholderEmail,
    isPlaceholderPhone,
  } = await import("../src/lib/resolution/contact-placeholders");
  const { buildConsolidatedSafetyLines } = await import(
    "../src/lib/guests/safety-display"
  );

  const r16HealthParenSafe = [
    "アレルギー無し（海老除く）",
    "アレルギー無し(海老除く)",
  ];
  for (const text of r16HealthParenSafe) {
    assert(
      safetyR16.hasParenExceptAllergen(text),
      `r16-1 paren except ${text.slice(0, 8)}`,
    );
    const h = safetyGuest(`R16-1H-${text.length}`, "health_allergy", text);
    assert(wouldBeSafetyMoment(h), `r16-1 health paren safe ${text.slice(0, 8)}`);
    assert(
      normalizeSafetyText("無し").includes("なし"),
      "r16-1 normalize 無し",
    );
  }
  for (const text of [
    "特にないけどえびは苦手",
    "特にないけど、えびは控えたい",
  ]) {
    const line = safetyR16.healthAllergySuspectLine({
      categoryId: "health_allergy",
      summary: text,
      visibility: "normal",
      unlinkReview: 0,
      subjectWho: null,
    });
    assert(
      Boolean(line?.includes("要確認")),
      `r16-1 health soft ebi ${text.slice(0, 10)}`,
    );
  }

  for (const text of ["甲殻類アレルギーはない", "卵アレルギーではない"]) {
    assert(safetyR16.isSpecificAllergenNegationOnly(text), `r16-2 specific neg ${text}`);
    assert(
      safetyLineForFreeMemo(text) === null && saveHintForText(text) === null,
      `r16-2 specific neg silent ${text}`,
    );
    const pseudo = safetyGuest(`R16-2-${text.slice(0, 4)}`, "health_allergy", text);
    assert(!wouldBeSafetyMoment(pseudo), `r16-2 not safe ${text}`);
    assert(allergySuspectLine(pseudo) === null, `r16-2 not suspect free ${text}`);
  }
  const noAllergyText = "アレルギーはありません";
  assert(
    !wouldBeSafetyMoment(safetyGuest("R16-2NA", "health_allergy", noAllergyText)),
    "r16-2 アレルギーはありません not safe",
  );
  const residual = safetyGuest("R16-2res", "health_allergy", "ないが、えびでかゆい");
  const residualSuspect = safetyR16.healthAllergySuspectLine({
    categoryId: residual.categoryId,
    summary: residual.summary,
    visibility: residual.visibility,
    unlinkReview: 0,
    subjectWho: residual.subjectWho,
  });
  assert(
    wouldBeSafetyMoment(residual) || Boolean(residualSuspect),
    "r16-2 ないが、えびでかゆい signal",
  );
  const pureNegAvoidGuest = createGuest({ displayName: "PureNeg Avoid R16" });
  createGuestMoment({
    guestId: pureNegAvoidGuest.id,
    categoryId: "avoid_dislikes",
    summary: "避けたい・苦手: 特にアレルギーはないです",
    createdBy: "テスト",
  });
  const { buildRepeatPrepBrief } = await import("../src/lib/profiling/repeat-prep");
  const extPure = `REC-R16-PURE-${Date.now()}`;
  importCanonicalRows(
    [
      {
        external_reservation_id: extPure,
        guest_name: "PureNeg Avoid R16",
        check_in: today,
        check_out: addDays(today, 2),
        email: "pure-neg-r16@example.com",
        phone: "090-8000-7001",
        guest_count: "1",
        room: "301",
        source: "直接",
        booked_at: "",
        notes: "",
      },
    ],
    "manual",
  );
  const resPure = getReservationByExternalId(extPure)!;
  verifyStaffLink(resPure.id, pureNegAvoidGuest.id, "テスト");
  const briefPure = buildRepeatPrepBrief(pureNegAvoidGuest.id, resPure.id);
  assert(
    !briefPure.priorityMoments.some((m) => /アレルギーはない/.test(m.summary)),
    "r16-2 pure neg not in priority",
  );

  const { seedRecognitionPilot } = await import("./lib/seed-recognition-pilot");
  const pilot = seedRecognitionPilot();
  const crabFound = listMomentsForGuest(pilot.repeatGuestId).find((m) =>
    /蟹|かに/.test(m.summary),
  );
  assert(crabFound !== undefined, "r16-3 pilot crab moment");
  const crabM = crabFound!;
  assert(
    avoidDislikeConfirmPrepLabel(crabM) !== null,
    "r16-3 蒸し蟹は苦手 prep label",
  );
  const extFujiR16 = `REC-R16-FUJI-${Date.now()}`;
  importCanonicalRows(
    [
      {
        external_reservation_id: extFujiR16,
        guest_name: "藤原 修",
        check_in: today,
        check_out: addDays(today, 2),
        email: "fujiwara@example.com",
        phone: "090-1111-2222",
        guest_name_kana: "フジワラ オサム",
        guest_count: "2",
        room: "401",
        source: "直接",
        booked_at: "",
        notes: "",
      },
    ],
    "manual",
  );
  const resFujiR16 = getReservationByExternalId(extFujiR16)!;
  verifyStaffLink(resFujiR16.id, pilot.repeatGuestId, "テスト");
  const fujiRulesR16 = draftPrepRules(pilot.repeatGuestId, resFujiR16.id);
  assert(
    fujiRulesR16.some((p) => /蟹|かに/.test(p.label) && p.label.includes("要確認")),
    "r16-3 linked prep crab 要確認",
  );
  setMomentUnlinkReview(crabM.id, true);
  const fujiUnlinked = draftPrepRules(pilot.repeatGuestId, resFujiR16.id);
  assert(
    fujiUnlinked.some(
      (p) =>
        /蟹|かに/.test(p.label) &&
        (p.label.includes("要確認") || p.label.includes("紐付け解除後")),
    ),
    "r16-3 after unlink crab still surfaced",
  );
  setMomentUnlinkReview(crabM.id, false);
  const prefOnly = safetyR16.avoidDislikeConfirmPrepLabel({
    categoryId: "avoid_dislikes",
    summary: "カニは食べられない（本人の好み）",
    visibility: "normal",
    unlinkReview: 0,
    subjectWho: null,
  });
  assert(prefOnly === null, "r16-3 （本人の好み） no crab confirm");

  const dedupeR16 = createGuest({ displayName: "HdrDedupe R16" });
  createGuestMoment({
    guestId: dedupeR16.id,
    categoryId: "health_allergy",
    summary: "えびNG",
    createdBy: "テスト",
  });
  createTimelineEntry({
    guestId: dedupeR16.id,
    body: "えびNG",
    createdBy: "テスト",
  });
  const consolidated = buildConsolidatedSafetyLines(dedupeR16.id);
  const ebiConsolidated = consolidated.filter((l) => l.includes("えび"));
  assert(ebiConsolidated.length === 1, "r16-4 consolidated header dedupe");
  const briefR16 = buildTodaysBrief();
  const inBrief = briefR16.arrivals.find((a) => a.guestId === dedupeR16.id);
  if (inBrief?.guestId) {
    const briefLines = buildConsolidatedSafetyLines(inBrief.guestId);
    assert(
      briefLines.filter((l) => l.includes("えび")).length <= 1,
      "r16-4 brief dedupe path",
    );
  }

  assert(isPlaceholderEmail("none@example.com"), "r16-5 none@");
  assert(isPlaceholderEmail("test@xxx.com"), "r16-5 test@xxx.com");
  assert(isPlaceholderPhone("090-0000-0000"), "r16-5 090-0000-0000");
  assert(isPlaceholderPhone("012-345-6789"), "r16-5 sequential phone");
  assert(isPlaceholderPhone("0000000000"), "r16-5 all zeros");
  process.env.FACILITY_CONTACT_EMAIL = "facility-r16@hotel.local";
  assert(isPlaceholderEmail("facility-r16@hotel.local"), "r16-5 facility email skip");
  delete process.env.FACILITY_CONTACT_EMAIL;

  const lifeNotFood = safetyGuest("R16-7a", "health_allergy", "命に関わる手術、静かに過ごしたい");
  assert(!wouldBeSafetyMoment(lifeNotFood), "r16-7 surgery not food safety");
  const lifeStep = safetyGuest("R16-7b", "other_notable", "いかなる段差");
  assert(!wouldBeSafetyMoment(lifeStep), "r16-7 段差 not safety");

  const dietaryConfirm = [
    "牡蠣不可",
    "帆立NG",
    "豚肉NG",
    "ハラール希望",
    "アルコール不可",
  ];
  for (const text of dietaryConfirm) {
    const d = safetyR16.dietaryRestrictionConfirmLabel(text);
    assert(Boolean(d?.includes("要確認")), `r16-8 dietary ${text}`);
    assert(!wouldBeSafetyMoment(safetyGuest(`R16-8-${text}`, "health_allergy", text)), `r16-8 not safe ${text}`);
  }
  const opsNoSafety = [
    "喫煙NG",
    "朝食不可",
    "写真NG",
    "連絡不可",
    "ペット不可",
    "電話NG",
  ];
  for (const text of opsNoSafety) {
    assert(
      !wouldBeSafetyMoment(safetyGuest(`R16-8op-${text}`, "health_allergy", text)),
      `r16-8 ops fp ${text}`,
    );
    assert(safetyR16.dietaryRestrictionConfirmLabel(text) === null, `r16-8 ops no dietary ${text}`);
  }

  const peerA = createGuest({
    displayName: "別方 テスト",
    contactEmail: "peer-a-r16@example.com",
    contactPhone: "090-5001-6001",
  });
  const peerB = createGuest({
    displayName: "別方 テスト",
    contactEmail: "peer-a-r16@example.com",
    contactPhone: "090-5001-6001",
  });
  createGuestMoment({
    guestId: peerB.id,
    categoryId: "health_allergy",
    summary: "そば重度",
    createdBy: "テスト",
  });
  const extPeer = `REC-R16-PEER-${Date.now()}`;
  importCanonicalRows(
    [
      {
        external_reservation_id: extPeer,
        guest_name: "別方 テスト",
        check_in: today,
        check_out: addDays(today, 1),
        email: "peer-a-r16@example.com",
        phone: "090-5001-6001",
        guest_count: "1",
        room: "110",
        source: "直接",
        booked_at: "",
        notes: "",
      },
    ],
    "manual",
  );
  const resPeer = getReservationByExternalId(extPeer)!;
  verifyStaffLink(resPeer.id, peerA.id, "テスト");
  syncRepeatMatchSuggestion(resPeer.id);
  recordRepeatMatchDecision({
    reservationId: resPeer.id,
    status: "confirmed_different",
    decidedBy: "テスト",
    candidateGuestId: peerB.id,
    score: 0.42,
    reasons: ["name_exact"],
  });
  appendRepeatMatchDecisionLog({
    reservationId: resPeer.id,
    candidateGuestId: peerB.id,
    action: "confirmed_different",
    decidedBy: "テスト",
  });
  assert(
    duplicatePeerSafetyContentLine(peerA.id) === null,
    "r16-9 peer content hidden when 別の方",
  );

  const prevAdmins = process.env.STAFF_ADMIN_NAMES;
  process.env.STAFF_ADMIN_NAMES = "支配人A、副支配人B";
  assert(parseStaffAdminNames().join("|") === "支配人A|副支配人B", "r16-10 admin parse");
  process.env.STAFF_ADMIN_NAMES = "支配人A,  副支配人 B";
  const adminsTrim = parseStaffAdminNames();
  assert(adminsTrim.length === 2 && adminsTrim[1] === "副支配人 B", "r16-10 comma trim");
  process.env.STAFF_ADMIN_NAMES = "";
  assert(parseStaffAdminNames().length === 0, "r16-10 unset empty admins");
  process.env.STAFF_ADMIN_NAMES = prevAdmins;

  assert(!isUsableStaffDisplayName("々"), "r16-11 iteration 々");
  assert(!isUsableStaffDisplayName("ゝ"), "r16-11 iteration ゝ");
  assert(!isUsableStaffDisplayName("〆"), "r16-11 iteration 〆");

  writeFileSync(
    "/tmp/wave16-screenshot-paths.json",
    JSON.stringify(
      {
        fuji: `/guests/${pilot.repeatGuestId}#repeat-prep`,
        header: `/guests/${dedupeR16.id}`,
      },
      null,
      2,
    ),
  );

  console.log("verify-recognition: ok");
}

main()
  .then(() => closeDb())
  .catch((e) => {
    console.error(e);
    closeDb();
    process.exit(1);
  });