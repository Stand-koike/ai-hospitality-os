import type { reservations } from "@/db/schema";
import { getGuestById } from "@/lib/repositories/guests";
import { listReservations } from "@/lib/repositories/reservations";
import { buildProfileGaps } from "@/lib/guests/profile-gaps";
import { isReturningGuest } from "@/lib/guests/repeat";
import { repeatPrepBriefAvailable } from "@/lib/profiling/repeat-prep";
import { arrivalDisplayForReservation } from "@/lib/guests/display-name";
import { buildConsolidatedSafetyLines } from "@/lib/guests/safety-display";
import { listDisplayAvoidances } from "@/lib/repositories/guest-avoid";
import { listAllergyMomentsForGuest } from "@/lib/guests/allergy-moments";
import { hasSafetyKeyword } from "./safety-notes";
import {
  buildRecognitionBriefMetrics,
  type RecognitionBriefMetrics,
} from "@/lib/recognition/brief-metrics";
import { listPendingRepeatMatchesForBrief, type PendingRepeatMatchBriefRow } from "@/lib/repositories/repeat-match";
import { getStayByReservationId } from "@/lib/repositories/stays";
import { listInHouseReservations } from "./in-house";
import { sortBriefRows } from "./sort-rows";
import { refreshCompletedStays } from "./stay-status";
import { getFacilityToday } from "./timezone";

type Reservation = typeof reservations.$inferSelect;

export type BriefRow = {
  reservationId: string;
  displayName: string;
  proxyLine: string | null;
  checkInDate: string;
  checkOutDate: string;
  roomLabel: string | null;
  source: string | null;
  notes: string | null;
  hasSafetyNote: boolean;
  guestResolutionStatus: "unresolved" | "linked";
  isRepeatGuest: boolean;
  guestId: string | null;
  /** 滞在目的（記録されている場合のみ）。予約メモとは別に表示する */
  purpose: string | null;
  profileGapCount: number;
  repeatPrepAvailable: boolean;
  primaryHref: string;
  safetyLines: string[];
};

export type TodaysBrief = {
  date: string;
  unresolvedCount: number;
  arrivals: BriefRow[];
  departures: BriefRow[];
  inHouseCount: number;
  recognitionMetrics: RecognitionBriefMetrics;
  pendingRepeatMatches: PendingRepeatMatchBriefRow[];
  /**
   * 本日の到着で同一人物の確認が必要な件数。
   * 候補がある予約と、候補のない紐付け待ちの予約を、予約ごとに1件として数える
   * （同じ予約を候補と紐付け待ちの両方で数えない。本日到着以外は含めない）。
   */
  identityCheckCount: number;
  /** 本日の到着のうち、同一人物の候補が出ている予約の ID */
  identityCandidateReservationIds: string[];
  /** 食べられない・避けたいものが1件もない紐付け済みお客様 */
  avoidUnconfirmedNames: string[];
  avoidUnconfirmedLine: string | null;
};

function toBriefRow(r: Reservation): BriefRow {
  const linked = r.guestResolutionStatus === "linked" && r.guestId;
  const guest = linked ? getGuestById(r.guestId!) : null;
  const arrival =
    linked && guest
      ? arrivalDisplayForReservation(r)
      : { callName: r.bookerName, proxyLine: null };
  const displayName = arrival.callName;
  const guestId = linked ? r.guestId : null;
  const isRepeat = guestId ? isReturningGuest(guestId) : false;
  const profileGapCount =
    guestId ? buildProfileGaps(guestId).profileGapCount : 0;
  const repeatPrepAvailable =
    guestId ? repeatPrepBriefAvailable(guestId) : false;
  const notes = r.notes?.trim() || null;
  const purpose = getStayByReservationId(r.id)?.purpose?.trim() || null;

  return {
    reservationId: r.id,
    displayName,
    proxyLine: linked && guest ? arrival.proxyLine : null,
    checkInDate: r.checkInDate,
    checkOutDate: r.checkOutDate,
    roomLabel: r.roomLabel,
    source: r.source,
    notes,
    hasSafetyNote: hasSafetyKeyword(notes),
    guestResolutionStatus: r.guestResolutionStatus as "unresolved" | "linked",
    isRepeatGuest: isRepeat,
    guestId,
    purpose,
    profileGapCount,
    repeatPrepAvailable,
    primaryHref: guestId ? `/guests/${guestId}` : `/resolution/${r.id}`,
    safetyLines: guestId ? buildConsolidatedSafetyLines(guestId) : [],
  };
}

function linkedGuestIdsForDay(
  all: Reservation[],
  today: string,
  inHouse: Reservation[],
): string[] {
  const ids = new Set<string>();
  for (const r of [...all.filter((x) => x.checkInDate === today), ...all.filter((x) => x.checkOutDate === today), ...inHouse]) {
    if (r.guestResolutionStatus === "linked" && r.guestId) ids.add(r.guestId);
  }
  return [...ids];
}


function dedupeArrivalGroups(rows: BriefRow[]): BriefRow[] {
  const seen = new Set<string>();
  return rows.filter((r) => {
    const key = r.guestId ?? r.reservationId;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export function buildTodaysBrief(today = getFacilityToday()): TodaysBrief {
  refreshCompletedStays(today);

  const all = listReservations();
  const arrivals = sortBriefRows(
    dedupeArrivalGroups(
      all.filter((r) => r.checkInDate === today).map(toBriefRow),
    ),
  );
  const departures = sortBriefRows(
    all.filter((r) => r.checkOutDate === today).map(toBriefRow),
  );
  const unresolvedCount = all.filter(
    (r) => r.guestResolutionStatus === "unresolved",
  ).length;

  // 同一人物の確認の対象は「本日の到着」だけにそろえる。
  // 候補がある予約は候補として1件、候補のない紐付け待ちも1件として数え、二重に数えない。
  const pendingMatches = listPendingRepeatMatchesForBrief(today);
  const candidateIds = [
    ...new Set(pendingMatches.map((m) => m.reservationId)),
  ];
  const candidateIdSet = new Set(candidateIds);
  const awaitingLinkCount = all.filter(
    (r) =>
      r.checkInDate === today &&
      (r.guestResolutionStatus === "unresolved" ||
        r.guestResolutionStatus === "reconfirm") &&
      !candidateIdSet.has(r.id),
  ).length;
  const identityCheckCount = candidateIds.length + awaitingLinkCount;

  const inHouse = listInHouseReservations(today);
  const inHouseGroups = new Set(
    inHouse.map((r) => r.guestId).filter(Boolean),
  ).size;

  const scopedGuestIds = linkedGuestIdsForDay(all, today, inHouse);
  const avoidUnconfirmedNames = scopedGuestIds
    .filter(
      (gid) =>
        listDisplayAvoidances(gid).length === 0 &&
        listAllergyMomentsForGuest(gid).length === 0,
    )
    .map((gid) => getGuestById(gid)?.displayName ?? "（不明）")
    .sort((a, b) => a.localeCompare(b, "ja"));

  const avoidUnconfirmedLine =
    avoidUnconfirmedNames.length > 0
      ? `食べられない・避けたいもの未確認: ${avoidUnconfirmedNames.length}名（${avoidUnconfirmedNames.join("、")}）`
      : null;

  return {
    date: today,
    unresolvedCount,
    arrivals,
    departures,
    inHouseCount: inHouseGroups,
    recognitionMetrics: buildRecognitionBriefMetrics(today),
    pendingRepeatMatches: pendingMatches,
    identityCheckCount,
    identityCandidateReservationIds: candidateIds,
    avoidUnconfirmedNames,
    avoidUnconfirmedLine,
  };
}
