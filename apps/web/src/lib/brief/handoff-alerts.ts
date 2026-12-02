import { listPendingActionRequired } from "@/lib/repositories/handoff";
import { getGuestById } from "@/lib/repositories/guests";
import { getReservationById } from "@/lib/repositories/reservations";

export type HandoffAlertRow = {
  noteId: string;
  guestId: string;
  guestName: string;
  reservationId: string | null;
  roomLabel: string | null;
  body: string;
  createdBy: string;
  recordedAt: string;
};

export function buildHandoffAlerts(): HandoffAlertRow[] {
  return listPendingActionRequired()
    .map((n): HandoffAlertRow | null => {
      const guest = getGuestById(n.guestId);
      if (!guest) return null;
      const res = n.reservationId
        ? getReservationById(n.reservationId)
        : null;
      return {
        noteId: n.id,
        guestId: n.guestId,
        guestName: guest.displayName,
        reservationId: n.reservationId,
        roomLabel: res?.roomLabel ?? null,
        body: n.body,
        createdBy: n.createdBy,
        recordedAt: n.recordedAt,
      };
    })
    .filter((x): x is HandoffAlertRow => x !== null);
}