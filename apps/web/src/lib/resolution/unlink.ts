import { and, eq, gte, inArray, isNull, or } from "drizzle-orm";
import {
  guestMoments,
  guests,
  prepChecklistItems,
  repeatMatchSuggestions,
  reservationParty,
  reservations,
  stays,
} from "@/db/schema";
import { getDb, withTransaction } from "@/db/client";
import { getGuestById, updateGuest } from "@/lib/repositories/guests";
import { appendRepeatMatchDecisionLog } from "@/lib/repositories/decision-log";
import { getReservationById, listReservations } from "@/lib/repositories/reservations";
import { syncRepeatMatchSuggestion } from "@/lib/repositories/repeat-match";
import { listStaysForGuest } from "@/lib/repositories/stays";
import { listDecisionLogForReservation } from "@/lib/repositories/decision-log";
import { parseLinkSnapshot } from "./link-snapshot";
import { ResolutionError } from "./errors";
import { revertGuestFieldsAfterUnlink } from "./guest-restore";
import { assertCanUnlinkReservation } from "./unlink-auth";

function deleteOrphanGuestIfNeeded(guestId: string) {
  const linked = listReservations().filter(
    (r) => r.guestId === guestId && r.guestResolutionStatus === "linked",
  );
  if (linked.length > 0) return;
  const guestStays = listStaysForGuest(guestId);
  if (guestStays.some((s) => s.status === "completed")) return;
  const db = getDb();
  db.delete(stays).where(eq(stays.guestId, guestId)).run();
  const momentCount = db
    .select({ id: guestMoments.id })
    .from(guestMoments)
    .where(eq(guestMoments.guestId, guestId))
    .all().length;
  if (momentCount > 0) return;
  db.delete(repeatMatchSuggestions)
    .where(eq(repeatMatchSuggestions.candidateGuestId, guestId))
    .run();
  db.delete(guests).where(eq(guests.id, guestId)).run();
}

function linkActiveSince(reservationId: string): string | null {
  const snap = parseLinkSnapshot(
    getReservationById(reservationId)?.identitySnapshotAtLink ?? null,
  );
  if (snap?.linkedAt) return snap.linkedAt;
  const row = listDecisionLogForReservation(reservationId).find(
    (r) => r.action === "confirmed_same" || r.action === "created_new",
  );
  return row?.decidedAt ?? null;
}

export function unlinkReservationFromGuest(
  reservationId: string,
  decidedBy: string,
) {
  const reservation = getReservationById(reservationId);
  if (!reservation) {
    throw new ResolutionError("予約が見つかりません", "not_found");
  }
  if (reservation.guestResolutionStatus === "unresolved" || !reservation.guestId) {
    throw new ResolutionError("未紐付けの予約です", "invalid");
  }

  assertCanUnlinkReservation(reservationId, decidedBy);

  const guestId = reservation.guestId;
  const guest = getGuestById(guestId);
  const linkSnap = parseLinkSnapshot(reservation.identitySnapshotAtLink);
  const linkedSince = linkActiveSince(reservationId);

  withTransaction(() => {
    const db = getDb();

    const autoMoments = db
      .select({ id: guestMoments.id })
      .from(guestMoments)
      .where(
        and(
          eq(guestMoments.guestId, guestId),
          eq(guestMoments.createdOrigin, "link_auto"),
          eq(guestMoments.relatedReservationId, reservationId),
        ),
      )
      .all();
    const autoIds = autoMoments.map((m) => m.id);

    db.delete(prepChecklistItems)
      .where(eq(prepChecklistItems.reservationId, reservationId))
      .run();

    if (autoIds.length > 0) {
      db.delete(prepChecklistItems)
        .where(inArray(prepChecklistItems.sourceMomentId, autoIds))
        .run();
      db.delete(guestMoments)
        .where(inArray(guestMoments.id, autoIds))
        .run();
    }

    const reviewWhere = linkedSince
      ? and(
          eq(guestMoments.guestId, guestId),
          eq(guestMoments.createdOrigin, "staff"),
          or(
            eq(guestMoments.relatedReservationId, reservationId),
            and(
              isNull(guestMoments.relatedReservationId),
              gte(guestMoments.recordedAt, linkedSince),
            ),
          ),
        )
      : and(
          eq(guestMoments.guestId, guestId),
          eq(guestMoments.createdOrigin, "staff"),
          eq(guestMoments.relatedReservationId, reservationId),
        );
    db.update(guestMoments).set({ unlinkReview: 1 }).where(reviewWhere).run();

    db.delete(reservationParty)
      .where(eq(reservationParty.reservationId, reservationId))
      .run();
    db.delete(stays).where(eq(stays.reservationId, reservationId)).run();

    db.update(reservations)
      .set({
        guestId: null,
        guestResolutionStatus: "unresolved",
        identitySnapshotAtLink: null,
      })
      .where(eq(reservations.id, reservationId))
      .run();

    if (guest && linkSnap?.guest) {
      const patch = revertGuestFieldsAfterUnlink(
        guest,
        linkSnap.guest,
        reservation,
        linkSnap.guestAfterLink,
      );
      if (Object.keys(patch).length > 0) {
        updateGuest(guestId, patch);
      }
    }

    appendRepeatMatchDecisionLog({
      reservationId,
      candidateGuestId: guestId,
      action: "unlinked",
      decidedBy,
      detail: { reason: "undo_or_manual_unlink" },
    });
  });

  syncRepeatMatchSuggestion(reservationId);
  deleteOrphanGuestIfNeeded(guestId);
  return { ok: true as const };
}