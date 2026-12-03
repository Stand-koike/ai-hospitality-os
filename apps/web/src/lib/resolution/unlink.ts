import { and, eq, inArray } from "drizzle-orm";
import {
  guestMoments,
  guests,
  prepChecklistItems,
  repeatMatchSuggestions,
  reservationParty,
  reservations,
  stays,
  timelineEntries,
  guestAllergies,
  guestDietaryRestrictions,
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
import { countUnlinkReviewItems } from "@/lib/guests/unlink-review-count";
import { syncPrepAfterGuestRecordChange } from "@/lib/profiling/sync-prep-after-record";
import { assertCanUnlinkReservation } from "./unlink-auth";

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
  const allergyCount = db
    .select({ id: guestAllergies.id })
    .from(guestAllergies)
    .where(eq(guestAllergies.guestId, guestId))
    .all().length;
  if (allergyCount > 0) return;
  const dietaryCount = db
    .select({ id: guestDietaryRestrictions.id })
    .from(guestDietaryRestrictions)
    .where(eq(guestDietaryRestrictions.guestId, guestId))
    .all().length;
  if (dietaryCount > 0) return;
  db.delete(repeatMatchSuggestions)
    .where(eq(repeatMatchSuggestions.candidateGuestId, guestId))
    .run();
  db.delete(guests).where(eq(guests.id, guestId)).run();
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
  const unlinkedAt = new Date().toISOString();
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

    const staffMoments = db
      .select()
      .from(guestMoments)
      .where(
        and(
          eq(guestMoments.guestId, guestId),
          eq(guestMoments.createdOrigin, "staff"),
        ),
      )
      .all();
    for (const m of staffMoments) {
      const inWindow =
        linkedSince && m.recordedAt >= linkedSince && m.recordedAt <= unlinkedAt;
      const flag = Boolean(inWindow) || m.relatedReservationId === reservationId;
      if (flag) {
        db.update(guestMoments)
          .set({ unlinkReview: 1 })
          .where(eq(guestMoments.id, m.id))
          .run();
      }
    }

    const timelines = db
      .select()
      .from(timelineEntries)
      .where(eq(timelineEntries.guestId, guestId))
      .all();
    for (const t of timelines) {
      const inWindow =
        linkedSince && t.recordedAt >= linkedSince && t.recordedAt <= unlinkedAt;
      const flag = Boolean(inWindow) || t.relatedReservationId === reservationId;
      if (flag) {
        db.update(timelineEntries)
          .set({ unlinkReview: 1 })
          .where(eq(timelineEntries.id, t.id))
          .run();
      }
    }

    const allergies = db
      .select()
      .from(guestAllergies)
      .where(eq(guestAllergies.guestId, guestId))
      .all();
    for (const a of allergies) {
      if (a.deletedAt) continue;
      const tiedToRes = a.linkedReservationId === reservationId;
      const inWindow =
        linkedSince && a.recordedAt >= linkedSince && a.recordedAt <= unlinkedAt;
      if (tiedToRes || inWindow) {
        db.update(guestAllergies)
          .set({ unlinkReview: 1 })
          .where(eq(guestAllergies.id, a.id))
          .run();
      }
    }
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
  syncPrepAfterGuestRecordChange(guestId);
  return {
    ok: true as const,
    guestId,
    reviewCount: countUnlinkReviewItems(guestId),
  };
}