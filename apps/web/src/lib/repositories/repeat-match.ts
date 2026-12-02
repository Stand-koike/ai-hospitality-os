import { and, eq, inArray } from "drizzle-orm";
import type { RepeatMatchStatus } from "@/db/schema";
import { repeatMatchSuggestions } from "@/db/schema";
import { getDb } from "@/db/client";
import { getFacilityToday } from "@/lib/brief/timezone";
import { bestRepeatMatchCandidate } from "@/lib/recognition/match-score";
import type { RepeatMatchReason } from "@/lib/recognition/match-reasons";
import { getReservationById, listReservations } from "@/lib/repositories/reservations";
import { getGuestById } from "@/lib/repositories/guests";
import { nowIso } from "@/lib/time";

export type StoredRepeatMatch = {
  reservationId: string;
  candidateGuestId: string;
  score: number;
  reasons: RepeatMatchReason[];
  status: RepeatMatchStatus;
  decidedBy: string | null;
  decidedAt: string | null;
};

function parseRow(row: typeof repeatMatchSuggestions.$inferSelect): StoredRepeatMatch {
  return {
    reservationId: row.reservationId,
    candidateGuestId: row.candidateGuestId,
    score: row.score,
    reasons: JSON.parse(row.reasonsJson) as RepeatMatchReason[],
    status: row.status as RepeatMatchStatus,
    decidedBy: row.decidedBy,
    decidedAt: row.decidedAt,
  };
}

export function getRepeatMatchForReservation(
  reservationId: string,
): StoredRepeatMatch | null {
  const row = getDb()
    .select()
    .from(repeatMatchSuggestions)
    .where(eq(repeatMatchSuggestions.reservationId, reservationId))
    .get();
  return row ? parseRow(row) : null;
}

export function syncRepeatMatchSuggestion(reservationId: string): StoredRepeatMatch | null {
  const reservation = getReservationById(reservationId);
  if (!reservation || reservation.guestResolutionStatus === "linked") {
    getDb()
      .delete(repeatMatchSuggestions)
      .where(eq(repeatMatchSuggestions.reservationId, reservationId))
      .run();
    return null;
  }
  const existing = getRepeatMatchForReservation(reservationId);
  if (existing && existing.status !== "pending") {
    return existing;
  }

  const best = bestRepeatMatchCandidate(reservation);
  const now = nowIso();
  if (!best) {
    getDb()
      .delete(repeatMatchSuggestions)
      .where(eq(repeatMatchSuggestions.reservationId, reservationId))
      .run();
    return null;
  }

  getDb()
    .insert(repeatMatchSuggestions)
    .values({
      reservationId,
      candidateGuestId: best.guestId,
      score: best.score,
      reasonsJson: JSON.stringify(best.reasons),
      status: "pending",
      decidedBy: null,
      decidedAt: null,
      createdAt: now,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: repeatMatchSuggestions.reservationId,
      set: {
        candidateGuestId: best.guestId,
        score: best.score,
        reasonsJson: JSON.stringify(best.reasons),
        updatedAt: now,
      },
    })
    .run();

  return getRepeatMatchForReservation(reservationId);
}

export function recordRepeatMatchDecision(input: {
  reservationId: string;
  status: "confirmed_same" | "confirmed_different";
  decidedBy: string;
  candidateGuestId?: string;
  score?: number;
  reasons?: RepeatMatchReason[];
}) {
  const now = nowIso();
  const existing = getRepeatMatchForReservation(input.reservationId);
  if (existing) {
    getDb()
      .update(repeatMatchSuggestions)
      .set({
        status: input.status,
        decidedBy: input.decidedBy,
        decidedAt: now,
        updatedAt: now,
      })
      .where(eq(repeatMatchSuggestions.reservationId, input.reservationId))
      .run();
    return;
  }
  if (!input.candidateGuestId) return;
  getDb()
    .insert(repeatMatchSuggestions)
    .values({
      reservationId: input.reservationId,
      candidateGuestId: input.candidateGuestId,
      score: input.score ?? 0,
      reasonsJson: JSON.stringify(input.reasons ?? []),
      status: input.status,
      decidedBy: input.decidedBy,
      decidedAt: now,
      createdAt: now,
      updatedAt: now,
    })
    .run();
}

export function markDifferentGuestOnly(
  reservationId: string,
  decidedBy: string,
): void {
  syncRepeatMatchSuggestion(reservationId);
  const existing = getRepeatMatchForReservation(reservationId);
  if (!existing) return;
  recordRepeatMatchDecision({
    reservationId,
    status: "confirmed_different",
    decidedBy,
    candidateGuestId: existing.candidateGuestId,
    score: existing.score,
    reasons: existing.reasons,
  });
}

export type PendingRepeatMatchBriefRow = {
  reservationId: string;
  bookerName: string;
  checkInDate: string;
  candidateGuestId: string;
  candidateName: string;
  reasons: RepeatMatchReason[];
  score: number;
};

export function listPendingRepeatMatchesForBrief(
  today = getFacilityToday(),
): PendingRepeatMatchBriefRow[] {
  const arrivals = listReservations().filter(
    (r) => r.checkInDate >= today && r.guestResolutionStatus === "unresolved",
  );
  const ids = arrivals.map((a) => a.id);
  if (ids.length === 0) return [];

  const rows = getDb()
    .select()
    .from(repeatMatchSuggestions)
    .where(
      and(
        inArray(repeatMatchSuggestions.reservationId, ids),
        eq(repeatMatchSuggestions.status, "pending"),
      ),
    )
    .all();

  return rows
    .map((row) => {
      const res = arrivals.find((a) => a.id === row.reservationId);
      const guest = getGuestById(row.candidateGuestId);
      if (!res || !guest) return null;
      return {
        reservationId: row.reservationId,
        bookerName: res.bookerName,
        checkInDate: res.checkInDate,
        candidateGuestId: row.candidateGuestId,
        candidateName: guest.displayName,
        reasons: JSON.parse(row.reasonsJson) as RepeatMatchReason[],
        score: row.score,
      };
    })
    .filter((r): r is PendingRepeatMatchBriefRow => r !== null)
    .sort((a, b) => a.checkInDate.localeCompare(b.checkInDate));
}