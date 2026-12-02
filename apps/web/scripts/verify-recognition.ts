/**
 * Phase A P0/P1 regression — recognition safety (round 2).
 */
import { prepareIsolatedVerifyDb } from "./verify-isolated-db";

prepareIsolatedVerifyDb("recognition");

import { closeDb } from "../src/db/client";
import { wouldBypassAuth } from "../src/lib/auth/config";
import { buildRepeatMatchFacts } from "../src/lib/recognition/match-facts";
import { bestRepeatMatchCandidate } from "../src/lib/recognition/match-score";
import { buildTodaysBrief } from "../src/lib/brief/today";
import { getFacilityToday } from "../src/lib/brief/timezone";
import { importCanonicalRows } from "../src/lib/import/run-import";
import { listDecisionLogForReservation } from "../src/lib/repositories/decision-log";
import { createGuest } from "../src/lib/repositories/guests";
import { createGuestMoment, listSafetyMoments } from "../src/lib/repositories/moments";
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
import {
  resolveToExistingGuest,
} from "../src/lib/resolution/resolve";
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
  syncRepeatMatchSuggestion,
  undoDifferentMark,
} from "../src/lib/repositories/repeat-match";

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

function main() {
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
  expectGuard422(() =>
    assertCanLinkExistingGuest(famRes, gPhone.id, false),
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
  assert(listSafetyMoments(allergyGuest.id).length === 1, "negation not safety");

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
  resolveToExistingGuest(past.id, allergyGuest.id, {
    decidedBy: "テスト",
    recognition: "confirmed_same",
    confirmedRisk: false,
  });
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
  resolveToExistingGuest(safeRes.id, allergyGuest.id, {
    decidedBy: "テスト",
    recognition: "confirmed_same",
  });

  const facts = buildRepeatMatchFacts(allergyGuest.id, safeRes.id);
  assert(!("keyAllergy" in facts && (facts as { keyAllergy?: string }).keyAllergy), "no allergy pre-confirm");

  expectGuard409(() =>
    assertCanLinkExistingGuest(
      listReservations().find((r) => r.id === safeRes.id)!,
      allergyGuest.id,
      true,
    ),
  );

  const before = getGuestById(allergyGuest.id)!;
  unlinkReservationFromGuest(safeRes.id, "テスト");
  const after = getGuestById(allergyGuest.id)!;
  assert(after.preferredCallName === before.preferredCallName || before.preferredCallName == null, "unlink guest restore partial");
  assert(listPrepChecklistForReservation(safeRes.id).length === 0, "unlink checklist");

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
  assert(!top.requireDeliberateConfirm, "kana/kanji same email no false family risk");

  resolveToExistingGuest(fujiRes.id, fujiGuest.id, {
    decidedBy: "テスト",
    recognition: "confirmed_same",
  });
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
  resolveToExistingGuest(re.id, allergyGuest.id, {
    decidedBy: "テスト",
    recognition: "confirmed_same",
  });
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
  const notesRes = getReservationByExternalId("REC-PREP-NOTES")!;
  resolveToExistingGuest(notesRes.id, allergyGuest.id, {
    decidedBy: "テスト",
    recognition: "confirmed_same",
  });
  const drafts = draftPrepRules(allergyGuest.id, notesRes.id, notesRes);
  assert(
    drafts.filter((d) => d.label.includes("予約メモ")).length >= 2,
    "prep reservation note lines",
  );
  assert(drafts.some((d) => d.label.startsWith("【安全】")), "prep safety all");
  assert(drafts.some((d) => d.tier === "collapsed") || drafts.length >= 4, "prep collapse tier");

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
  resolveToExistingGuest(proxyRes.id, proxyG.id, { decidedBy: "テスト" });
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

  console.log("verify-recognition: ok");
}

main();
closeDb();