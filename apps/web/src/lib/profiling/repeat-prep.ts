import type { MomentCategoryId } from "@/db/schema";
import { buildProfileGaps } from "@/lib/guests/profile-gaps";
import { isReturningGuest } from "@/lib/guests/repeat";
import { buildGuestSummary } from "@/lib/guests/summary";
import { getReservationById } from "@/lib/repositories/reservations";
import { getCategoryDef } from "@/lib/moments/categories";
import { latestMomentsByCategory, totalMomentCount } from "@/lib/repositories/moments";
import {
  getPartyByReservationId,
  listPastPartiesForGuest,
} from "@/lib/repositories/party";
import { resolveLastVisitDates } from "@/lib/profiling/last-visit";
import { getSeasonalContext } from "./seasonal-rules";
import {
  isExactAllergyNegationOnly,
  isSpecificAllergenNegationOnly,
} from "@/lib/moments/safety";

const PRIORITY_CATEGORIES: MomentCategoryId[] = [
  "avoid_dislikes",
  "food_drink",
  "companions",
  "service_style",
  "room_bedding",
  "trip_purpose",
  "conversation_interests",
];

export type RepeatPrepMoment = {
  categoryId: string;
  categoryLabel: string;
  summary: string;
  momentId: string;
  occurredAt: string;
  priority: boolean;
};

export type RepeatPrepParty = {
  reservationId: string;
  adultsCount: number;
  childrenCount: number;
  relationshipLabel: string | null;
  memberNames: string | null;
  recordedAt: string;
};

export type RepeatPrepBrief = {
  eligible: boolean;
  guestId: string;
  reservationId: string | null;
  checkInDate: string | null;
  seasonLabel: string | null;
  seasonalRules: { ruleId: string; label: string; excerpt: string }[];
  lastCompletedCheckOut: string | null;
  lastCompletedCheckIn: string | null;
  lastVisitSource: "completed_stay" | "past_reservation" | null;
  priorityMoments: RepeatPrepMoment[];
  otherMoments: RepeatPrepMoment[];
  pastParties: RepeatPrepParty[];
  currentPartyRecorded: boolean;
  profileGaps: { categoryId: string; label: string }[];
  partyGap: boolean;
  momentCount: number;
};

function formatMoments(map: Map<MomentCategoryId, { id: string; summary: string; occurredAt: string; categoryId: MomentCategoryId }>): {
  priority: RepeatPrepMoment[];
  other: RepeatPrepMoment[];
} {
  const priority: RepeatPrepMoment[] = [];
  const other: RepeatPrepMoment[] = [];
  for (const cat of PRIORITY_CATEGORIES) {
    const m = map.get(cat);
    if (!m) continue;
    if (
      isExactAllergyNegationOnly(m.summary) ||
      isSpecificAllergenNegationOnly(m.summary)
    ) {
      continue;
    }
    const entry: RepeatPrepMoment = {
      categoryId: cat,
      categoryLabel: getCategoryDef(cat)?.label ?? cat,
      summary: m.summary,
      momentId: m.id,
      occurredAt: m.occurredAt,
      priority: cat === "avoid_dislikes" || cat === "food_drink",
    };
    if (entry.priority) priority.push(entry);
    else other.push(entry);
  }
  return { priority, other };
}

export function buildRepeatPrepBrief(
  guestId: string,
  reservationId?: string | null,
): RepeatPrepBrief {
  const summary = buildGuestSummary(guestId);
  const eligible = isReturningGuest(guestId);
  let reservation =
    reservationId != null
      ? getReservationById(reservationId)
      : summary?.currentReservation ?? null;
  if (
    reservation &&
    reservation.guestId !== guestId &&
    reservation.guestResolutionStatus === "linked"
  ) {
    reservation = null;
  }
  if (!reservation) {
    reservation = summary?.currentReservation ?? null;
  }

  if (!summary || !eligible) {
    return {
      eligible: false,
      guestId,
      reservationId: reservation?.id ?? null,
      checkInDate: reservation?.checkInDate ?? null,
      seasonLabel: null,
      seasonalRules: [],
      lastCompletedCheckOut: summary?.lastCompletedCheckOut ?? null,
      lastCompletedCheckIn: null,
      lastVisitSource: null,
      priorityMoments: [],
      otherMoments: [],
      pastParties: [],
      currentPartyRecorded: false,
      profileGaps: [],
      partyGap: false,
      momentCount: totalMomentCount(guestId),
    };
  }

  const lastVisit = resolveLastVisitDates(
    guestId,
    reservation?.checkInDate ?? null,
  );

  const latest = latestMomentsByCategory(guestId);
  const { priority, other } = formatMoments(latest);

  const rid = reservation?.id ?? null;
  const pastParties = listPastPartiesForGuest(guestId, rid ?? undefined).map(
    (p): RepeatPrepParty => ({
      reservationId: p.reservationId,
      adultsCount: p.adultsCount,
      childrenCount: p.childrenCount,
      relationshipLabel: p.relationshipLabel,
      memberNames: p.memberNames,
      recordedAt: p.recordedAt,
    }),
  );

  const currentParty = rid ? getPartyByReservationId(rid) : null;
  const gaps = buildProfileGaps(guestId);
  const partyGap = !!rid && !currentParty;

  return {
    eligible: true,
    guestId,
    reservationId: rid,
    checkInDate: reservation?.checkInDate ?? null,
    seasonLabel: reservation?.checkInDate
      ? getSeasonalContext(reservation.checkInDate).seasonLabel
      : null,
    seasonalRules: reservation?.checkInDate
      ? getSeasonalContext(reservation.checkInDate).rules
      : [],
    lastCompletedCheckOut:
      lastVisit.checkOutDate ?? summary.lastCompletedCheckOut,
    lastCompletedCheckIn: lastVisit.checkInDate,
    lastVisitSource: lastVisit.source,
    priorityMoments: priority,
    otherMoments: other,
    pastParties,
    currentPartyRecorded: !!currentParty,
    profileGaps: gaps.gaps,
    partyGap,
    momentCount: totalMomentCount(guestId),
  };
}

export function repeatPrepBriefAvailable(guestId: string): boolean {
  return isReturningGuest(guestId) && totalMomentCount(guestId) >= 1;
}