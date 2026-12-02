import { eq } from "drizzle-orm";
import { guestMoments, prepChecklistItems, reservationParty, reservations, stays } from "@/db/schema";
import { getDb } from "@/db/client";
import { getGuestById, updateGuest } from "@/lib/repositories/guests";
import { appendRepeatMatchDecisionLog } from "@/lib/repositories/decision-log";
import { getReservationById } from "@/lib/repositories/reservations";
import { syncRepeatMatchSuggestion } from "@/lib/repositories/repeat-match";
import { parseLinkSnapshot } from "./link-snapshot";
import { ResolutionError } from "./errors";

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

  const guestId = reservation.guestId;
  const guest = getGuestById(guestId);
  const linkSnap = parseLinkSnapshot(reservation.identitySnapshotAtLink);

  const db = getDb();
  db.delete(prepChecklistItems)
    .where(eq(prepChecklistItems.reservationId, reservationId))
    .run();
  db.delete(reservationParty)
    .where(eq(reservationParty.reservationId, reservationId))
    .run();
  db.delete(stays).where(eq(stays.reservationId, reservationId)).run();
  db.delete(guestMoments)
    .where(eq(guestMoments.relatedReservationId, reservationId))
    .run();

  db.update(reservations)
    .set({
      guestId: null,
      guestResolutionStatus: "unresolved",
      identitySnapshotAtLink: null,
    })
    .where(eq(reservations.id, reservationId))
    .run();

  if (guest && linkSnap?.guest) {
    updateGuest(guestId, {
      displayName: linkSnap.guest.displayName,
      nameKana: linkSnap.guest.nameKana,
      nameAliases: linkSnap.guest.nameAliases,
      preferredCallName: linkSnap.guest.preferredCallName,
    });
  }

  appendRepeatMatchDecisionLog({
    reservationId,
    candidateGuestId: guestId,
    action: "unlinked",
    decidedBy,
    detail: { reason: "undo_or_manual_unlink" },
  });

  syncRepeatMatchSuggestion(reservationId);
  return { ok: true as const };
}