import type { reservations } from "@/db/schema";
import { getGuestById, listGuests } from "@/lib/repositories/guests";
import { listReservations } from "@/lib/repositories/reservations";
import { buildProfileGaps } from "@/lib/guests/profile-gaps";
import { isReturningGuest } from "@/lib/guests/repeat";
import { repeatPrepBriefAvailable } from "@/lib/profiling/repeat-prep";
import { arrivalDisplayForReservation } from "@/lib/guests/display-name";
import { buildConsolidatedSafetyLines } from "@/lib/guests/safety-display";
import { countUnlinkReviewItems } from "@/lib/guests/unlink-review-count";
import { countPendingAllergyMomentMigrations } from "@/lib/repositories/guest-allergies";
import { needsAllergyCheckAtArrival } from "@/lib/allergies/status";
import { hasSafetyKeyword } from "./safety-notes";
import {
  buildRecognitionBriefMetrics,
  type RecognitionBriefMetrics,
} from "@/lib/recognition/brief-metrics";
import { listPendingRepeatMatchesForBrief, type PendingRepeatMatchBriefRow } from "@/lib/repositories/repeat-match";
import { buildHandoffAlerts, type HandoffAlertRow } from "./handoff-alerts";
import { listInHouseReservations } from "./in-house";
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
  profileGapCount: number;
  repeatPrepAvailable: boolean;
  primaryHref: string;
  safetyLines: string[];
  unlinkReviewCount: number;
  allergyMigrationPendingCount: number;
  allergyUnconfirmed: boolean;
};

export type UnlinkReviewBriefGuest = {
  guestId: string;
  displayName: string;
  count: number;
};

export type TodaysBrief = {
  date: string;
  unresolvedCount: number;
  allergyMigrationPendingTotal: number;
  arrivals: BriefRow[];
  departures: BriefRow[];
  inHouseCount: number;
  pendingHandoffs: HandoffAlertRow[];
  recognitionMetrics: RecognitionBriefMetrics;
  pendingRepeatMatches: PendingRepeatMatchBriefRow[];
  unlinkReviewGuests: UnlinkReviewBriefGuest[];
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
    profileGapCount,
    repeatPrepAvailable,
    primaryHref: guestId ? `/guests/${guestId}` : `/resolution/${r.id}`,
    safetyLines: guestId ? buildConsolidatedSafetyLines(guestId) : [],
    unlinkReviewCount: guestId ? countUnlinkReviewItems(guestId) : 0,
    allergyMigrationPendingCount: guestId
      ? countPendingAllergyMomentMigrations(guestId)
      : 0,
    allergyUnconfirmed: guestId ? needsAllergyCheckAtArrival(guestId) : false,
  };
}

function sortByName(rows: BriefRow[]): BriefRow[] {
  return [...rows].sort((a, b) =>
    a.displayName.localeCompare(b.displayName, "ja"),
  );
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
  const arrivals = dedupeArrivalGroups(
    sortByName(all.filter((r) => r.checkInDate === today).map(toBriefRow)),
  );
  const departures = sortByName(
    all.filter((r) => r.checkOutDate === today).map(toBriefRow),
  );
  const unresolvedCount = all.filter(
    (r) => r.guestResolutionStatus === "unresolved",
  ).length;

  const inHouse = listInHouseReservations(today);
  const inHouseGroups = new Set(
    inHouse.map((r) => r.guestId).filter(Boolean),
  ).size;

  const unlinkReviewGuests = listGuests()
    .map((g) => ({
      guestId: g.id,
      displayName: g.displayName,
      count: countUnlinkReviewItems(g.id),
    }))
    .filter((g) => g.count > 0)
    .sort((a, b) => a.displayName.localeCompare(b.displayName, "ja"));

  const migrationGuests = new Set<string>();
  let allergyMigrationPendingTotal = 0;
  for (const row of [...arrivals, ...departures]) {
    if (!row.guestId || row.allergyMigrationPendingCount <= 0) continue;
    if (migrationGuests.has(row.guestId)) continue;
    migrationGuests.add(row.guestId);
    allergyMigrationPendingTotal += row.allergyMigrationPendingCount;
  }

  return {
    date: today,
    unresolvedCount,
    allergyMigrationPendingTotal,
    arrivals,
    departures,
    inHouseCount: inHouseGroups,
    pendingHandoffs: buildHandoffAlerts(),
    recognitionMetrics: buildRecognitionBriefMetrics(today),
    pendingRepeatMatches: listPendingRepeatMatchesForBrief(today),
    unlinkReviewGuests,
  };
}
