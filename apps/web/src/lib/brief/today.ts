import type { reservations } from "@/db/schema";
import { getGuestById } from "@/lib/repositories/guests";
import { listReservations } from "@/lib/repositories/reservations";
import { buildProfileGaps } from "@/lib/guests/profile-gaps";
import { isReturningGuest } from "@/lib/guests/repeat";
import { repeatPrepBriefAvailable } from "@/lib/profiling/repeat-prep";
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
};

export type TodaysBrief = {
  date: string;
  unresolvedCount: number;
  arrivals: BriefRow[];
  departures: BriefRow[];
  inHouseCount: number;
  pendingHandoffs: HandoffAlertRow[];
  recognitionMetrics: RecognitionBriefMetrics;
  pendingRepeatMatches: PendingRepeatMatchBriefRow[];
};

function toBriefRow(r: Reservation): BriefRow {
  const linked = r.guestResolutionStatus === "linked" && r.guestId;
  const guest = linked ? getGuestById(r.guestId!) : null;
  const displayName = guest?.displayName ?? r.bookerName;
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
  };
}

function sortByName(rows: BriefRow[]): BriefRow[] {
  return [...rows].sort((a, b) =>
    a.displayName.localeCompare(b.displayName, "ja"),
  );
}

export function buildTodaysBrief(today = getFacilityToday()): TodaysBrief {
  refreshCompletedStays(today);

  const all = listReservations();
  const arrivals = sortByName(
    all.filter((r) => r.checkInDate === today).map(toBriefRow),
  );
  const departures = sortByName(
    all.filter((r) => r.checkOutDate === today).map(toBriefRow),
  );
  const unresolvedCount = all.filter(
    (r) => r.guestResolutionStatus === "unresolved",
  ).length;

  const inHouse = listInHouseReservations(today);

  return {
    date: today,
    unresolvedCount,
    arrivals,
    departures,
    inHouseCount: inHouse.length,
    pendingHandoffs: buildHandoffAlerts(),
    recognitionMetrics: buildRecognitionBriefMetrics(today),
    pendingRepeatMatches: listPendingRepeatMatchesForBrief(today),
  };
}
