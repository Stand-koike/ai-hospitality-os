import type { guests, reservations } from "@/db/schema";
import type { GuestStateSnapshot } from "./link-snapshot";
import { normalizePersonName } from "./name-normalize";

type Guest = typeof guests.$inferSelect;
type Reservation = typeof reservations.$inferSelect;

export function revertGuestFieldsAfterUnlink(
  current: Guest,
  snap: GuestStateSnapshot,
  reservation: Reservation,
  afterLink?: GuestStateSnapshot | null,
): Partial<{
  displayName: string;
  nameKana: string | null;
  nameAliases: string | null;
  preferredCallName: string | null;
}> {
  const patch: Partial<{
    displayName: string;
    nameKana: string | null;
    nameAliases: string | null;
    preferredCallName: string | null;
  }> = {};

  const written = afterLink ?? null;
  const booker = reservation.bookerName.trim();
  const ownReservation =
    normalizePersonName(booker) === normalizePersonName(snap.displayName);

  if (written?.displayName && current.displayName === written.displayName) {
    if (written.displayName !== snap.displayName) {
      patch.displayName = snap.displayName;
    }
  }

  if (!ownReservation && written?.preferredCallName) {
    const wroteCall = written.preferredCallName.trim();
    if (current.preferredCallName === wroteCall) {
      if (wroteCall !== (snap.preferredCallName?.trim() || snap.displayName)) {
        patch.preferredCallName =
          snap.preferredCallName?.trim() || snap.displayName;
      }
    }
  }

  if (written?.nameKana && current.nameKana === written.nameKana && snap.nameKana) {
    patch.nameKana = snap.nameKana;
  } else if (current.nameKana === reservation.guestNameKana && snap.nameKana) {
    patch.nameKana = snap.nameKana;
  }

  if (
    written?.nameAliases != null &&
    current.nameAliases === written.nameAliases &&
    snap.nameAliases != null
  ) {
    patch.nameAliases = snap.nameAliases;
  }

  return patch;
}