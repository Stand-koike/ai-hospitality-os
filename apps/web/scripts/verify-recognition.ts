/**
 * Phase A P0 regression — recognition safety.
 */
import { prepareIsolatedVerifyDb } from "./verify-isolated-db";

prepareIsolatedVerifyDb("recognition");

import { closeDb } from "../src/db/client";
import { buildTodaysBrief } from "../src/lib/brief/today";
import { buildPrepChecklistForReservation } from "../src/lib/profiling/prep-checklist";
import { bestRepeatMatchCandidate } from "../src/lib/recognition/match-score";
import { appendRepeatMatchDecisionLog, listDecisionLogForReservation } from "../src/lib/repositories/decision-log";
import {
  getRepeatMatchForReservation,
  syncRepeatMatchSuggestion,
} from "../src/lib/repositories/repeat-match";
import { createGuest } from "../src/lib/repositories/guests";
import { createGuestMoment } from "../src/lib/repositories/moments";
import {
  getReservationByExternalId,
  listReservations,
} from "../src/lib/repositories/reservations";
import {
  resolveToExistingGuest,
} from "../src/lib/resolution/resolve";
import { unlinkReservationFromGuest } from "../src/lib/resolution/unlink";
import { createStay } from "../src/lib/repositories/stays";
import { importCanonicalRows } from "../src/lib/import/run-import";
import { listPrepChecklistForReservation } from "../src/lib/repositories/prep-checklist";
import { listSafetyMoments } from "../src/lib/repositories/moments";
import { normalizePhone } from "../src/lib/resolution/name-normalize";
import { getFacilityToday } from "../src/lib/brief/timezone";

function assert(cond: boolean, msg: string) {
  if (!cond) throw new Error(msg);
}

function addDays(iso: string, d: number) {
  const [y, m, day] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, day + d)).toISOString().slice(0, 10);
}

function main() {
  const today = getFacilityToday();

  const gPhone = createGuest({
    displayName: "山田 太郎",
    contactPhone: "090-1234-5678",
    contactEmail: "yamada@example.com",
  });
  importCanonicalRows(
    [
      {
        external_reservation_id: "REC-FAM-PHONE",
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
  const famRes = getReservationByExternalId("REC-FAM-PHONE")!;
  const famTop = bestRepeatMatchCandidate(famRes)!;
  assert(famTop.requireDeliberateConfirm, "family same phone deliberate");
  assert(!famTop.reasons.includes("phone_match") || famTop.score >= 50, "full phone only");

  importCanonicalRows(
    [
      {
        external_reservation_id: "REC-LAST4",
        guest_name: "無関係 花子",
        check_in: today,
        check_out: addDays(today, 1),
        email: "none@example.com",
        phone: "090-0000-5678",
        guest_count: "1",
      },
    ],
    "manual",
  );
  const last4Res = getReservationByExternalId("REC-LAST4")!;
  const last4Top = bestRepeatMatchCandidate(last4Res);
  assert(!last4Top || last4Top.guestId !== gPhone.id, "last-4 must not match");

  createGuest({
    displayName: "秘書 共有",
    contactEmail: "shared@corp.example.com",
    contactPhone: "03-1111-2222",
  });
  importCanonicalRows(
    [
      {
        external_reservation_id: "REC-SEC-EMAIL",
        guest_name: "経営 太郎",
        check_in: today,
        check_out: addDays(today, 1),
        email: "shared@corp.example.com",
        phone: "03-9999-0000",
        guest_count: "1",
      },
    ],
    "manual",
  );
  const secRes = getReservationByExternalId("REC-SEC-EMAIL")!;
  const secTop = bestRepeatMatchCandidate(secRes);
  assert(!!secTop?.requireDeliberateConfirm, "shared email secretary");

  const a = createGuest({
    displayName: "鈴木 太郎",
    contactEmail: "taro.a@example.com",
    contactPhone: "080-1000-0001",
  });
  createGuest({
    displayName: "鈴木 太郎",
    contactEmail: "taro.b@example.com",
    contactPhone: "080-2000-0002",
  });
  importCanonicalRows(
    [
      {
        external_reservation_id: "REC-SAME-NAME",
        guest_name: "鈴木 太郎",
        check_in: today,
        check_out: addDays(today, 1),
        email: "taro.a@example.com",
        phone: "080-1000-0001",
        guest_count: "1",
      },
    ],
    "manual",
  );
  const sn = getReservationByExternalId("REC-SAME-NAME")!;
  const snTop = bestRepeatMatchCandidate(sn)!;
  assert(snTop.guestId === a.id, "same name picks contact match");
  syncRepeatMatchSuggestion(sn.id);
  assert(getRepeatMatchForReservation(sn.id)?.status === "pending", "no auto link");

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
    summary: "パクチーが苦手",
    createdBy: "テスト",
  });
  assert(listSafetyMoments(allergyGuest.id).length >= 1, "allergy retained");

  importCanonicalRows(
    [
      {
        external_reservation_id: "REC-PAST-SAFE",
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
  const pastSafe = getReservationByExternalId("REC-PAST-SAFE")!;
  resolveToExistingGuest(pastSafe.id, allergyGuest.id, {
    decidedBy: "テスト",
    recognition: "confirmed_same",
  });
  createStay({
    guestId: allergyGuest.id,
    reservationId: pastSafe.id,
    checkInDate: pastSafe.checkInDate,
    checkOutDate: pastSafe.checkOutDate,
    status: "completed",
  });

  importCanonicalRows(
    [
      {
        external_reservation_id: "REC-REPEAT-SAFE",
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
  const safeRes = getReservationByExternalId("REC-REPEAT-SAFE")!;
  resolveToExistingGuest(safeRes.id, allergyGuest.id, {
    decidedBy: "テスト",
    recognition: "confirmed_same",
  });
  const checklist = buildPrepChecklistForReservation(allergyGuest.id, safeRes.id);
  assert(
    checklist.some((c) => c.label.includes("そばアレルギー")),
    "allergy on checklist",
  );
  assert(checklist.length >= 2, "multiple checklist items");

  unlinkReservationFromGuest(safeRes.id, "テスト");
  assert(listPrepChecklistForReservation(safeRes.id).length === 0, "unlink clears checklist");
  assert(
    listReservations().find((r) => r.id === safeRes.id)?.guestResolutionStatus ===
      "unresolved",
    "unlink",
  );

  resolveToExistingGuest(safeRes.id, allergyGuest.id, {
    decidedBy: "テスト",
    recognition: "confirmed_same",
  });
  const beforeLogs = listDecisionLogForReservation(safeRes.id).length;
  appendRepeatMatchDecisionLog({
    reservationId: safeRes.id,
    action: "confirmed_same",
    decidedBy: "テスト2",
  });
  assert(
    listDecisionLogForReservation(safeRes.id).length >= beforeLogs,
    "append-only log",
  );

  importCanonicalRows(
    [
      {
        external_reservation_id: "REC-REPEAT-SAFE",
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
  const reimported = listReservations().find((r) => r.id === safeRes.id)!;
  assert(reimported.guestResolutionStatus === "reconfirm", "re-import name change");

  const brief = buildTodaysBrief(today);
  assert(brief.recognitionMetrics.repeatTotal >= 1, "brief metrics");

  assert(
    !normalizePhone("090-1234-5678").endsWith(normalizePhone("090-0000-1234")),
    "phone sanity",
  );

  console.log("verify-recognition: ok");
}

main();
closeDb();