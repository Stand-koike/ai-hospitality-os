import { eq } from "drizzle-orm";
import { prepChecklistItems, reservationParty, reservations, stays } from "@/db/schema";
import { getDb } from "@/db/client";
import { getGuestById, updateGuest } from "@/lib/repositories/guests";
import { appendRepeatMatchDecisionLog } from "@/lib/repositories/decision-log";
import { getReservationById } from "@/lib/repositories/reservations";
import { syncRepeatMatchSuggestion } from "@/lib/repositories/repeat-match";
import { parseIdentitySnapshot } from "./identity-snapshot";
import { ResolutionError } from "./resolve";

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
  const snapshot = parseIdentitySnapshot(reservation.identitySnapshotAtLink);
  const kanaAtLink = snapshot?.guestNameKana ?? reservation.guestNameKana;

  const db = getDb();
  db.delete(prepChecklistItems)
    .where(eq(prepChecklistItems.reservationId, reservationId))
    .run();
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

  if (
    guest &&
    kanaAtLink &&
    guest.nameKana?.trim() === kanaAtLink.trim() &&
    reservation.guestNameKana?.trim() === kanaAtLink.trim()
  ) {
    updateGuest(guestId, { nameKana: null });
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