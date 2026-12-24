import { eq } from "drizzle-orm";
import {
  guestFoodAvoidances,
  guestMoments,
  guests,
  repeatMatchSuggestions,
  reservationParty,
  reservations,
  stays,
  timelineEntries,
} from "@/db/schema";
import { getDb, withTransaction } from "@/db/client";
import { getGuestById, updateGuest } from "@/lib/repositories/guests";
import { appendRepeatMatchDecisionLog } from "@/lib/repositories/decision-log";
import { getReservationById, listReservations } from "@/lib/repositories/reservations";
import { syncRepeatMatchSuggestion } from "@/lib/repositories/repeat-match";
import { listStaysForGuest } from "@/lib/repositories/stays";
import { listDecisionLogForReservation } from "@/lib/repositories/decision-log";
import { parseLinkSnapshot } from "./link-snapshot";
import { moveAvoidancesToDetachedOnUnlink } from "@/lib/repositories/guest-avoid";
import { ResolutionError } from "./errors";
import { revertGuestFieldsAfterUnlink } from "./guest-restore";
import { assertCanUnlinkReservation } from "./unlink-auth";
import { nowIso } from "@/lib/time";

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

import { DETACHED_GUEST_ID } from "@/lib/guests/detached-guest";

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
  const avoidCount = db
    .select({ id: guestFoodAvoidances.id })
    .from(guestFoodAvoidances)
    .where(eq(guestFoodAvoidances.guestId, guestId))
    .all().length;
  if (avoidCount > 0) return;
  db.delete(repeatMatchSuggestions)
    .where(eq(repeatMatchSuggestions.candidateGuestId, guestId))
    .run();
  db.delete(guests).where(eq(guests.id, guestId)).run();
}

function ensureDetachedGuest(db: ReturnType<typeof getDb>) {
  const row = db.select().from(guests).where(eq(guests.id, DETACHED_GUEST_ID)).get();
  if (row) return;
  const at = nowIso();
  db.insert(guests)
    .values({
      id: DETACHED_GUEST_ID,
      displayName: "退避記録",
      createdAt: at,
      updatedAt: at,
    })
    .run();
}

export function unlinkReservationFromGuest(
  reservationId: string,
  decidedBy: string,
): {
  ok: true;
  guestId: string;
  reviewCount: number;
  movedCounts: { moments: number; timelineEntries: number; avoidances: number };
} {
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

  const movedCounts = { moments: 0, timelineEntries: 0, avoidances: 0 };

  withTransaction(() => {
    const db = getDb();
    ensureDetachedGuest(db);

    const moments = db
      .select()
      .from(guestMoments)
      .where(eq(guestMoments.guestId, guestId))
      .all();
    for (const m of moments) {
      // 別の予約に明示的に紐づく記録は、この予約の解除では動かさない。
      // 予約未指定で紐付け中に書かれた記録だけ、従来どおりこの予約の記録として退避する。
      const tied =
        m.relatedReservationId === reservationId ||
        (!m.relatedReservationId &&
          linkedSince &&
          m.recordedAt >= linkedSince &&
          m.recordedAt <= unlinkedAt);
      if (!tied) continue;
      db.update(guestMoments)
        .set({
          guestId: DETACHED_GUEST_ID,
          relatedReservationId: reservationId,
        })
        .where(eq(guestMoments.id, m.id))
        .run();
      movedCounts.moments += 1;
    }

    const timelines = db
      .select()
      .from(timelineEntries)
      .where(eq(timelineEntries.guestId, guestId))
      .all();
    for (const t of timelines) {
      const tied =
        t.relatedReservationId === reservationId ||
        (!t.relatedReservationId &&
          linkedSince &&
          t.recordedAt >= linkedSince &&
          t.recordedAt <= unlinkedAt);
      if (!tied) continue;
      db.update(timelineEntries)
        .set({
          guestId: DETACHED_GUEST_ID,
          relatedReservationId: reservationId,
        })
        .where(eq(timelineEntries.id, t.id))
        .run();
      movedCounts.timelineEntries += 1;
    }

    movedCounts.avoidances = moveAvoidancesToDetachedOnUnlink({
      guestId,
      reservationId,
      linkedSince,
      unlinkedAt,
      actor: decidedBy,
    });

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
      detail: {
        reason: "undo_or_manual_unlink",
        movedToReservation: { ...movedCounts },
      },
    });
  });

  syncRepeatMatchSuggestion(reservationId);
  deleteOrphanGuestIfNeeded(guestId);
  return {
    ok: true as const,
    guestId,
    reviewCount: 0,
    movedCounts,
  };
}