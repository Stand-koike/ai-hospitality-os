import type { guests, reservations } from "@/db/schema";
import type { GuestStateSnapshot } from "./link-snapshot";

type Guest = typeof guests.$inferSelect;
type Reservation = typeof reservations.$inferSelect;

export function revertGuestFieldsAfterUnlink(
  current: Guest,
  snap: GuestStateSnapshot,
  reservation: Reservation,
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

  const booker = reservation.bookerName.trim();

  if (snap.displayName !== booker && current.displayName === booker) {
    patch.displayName = snap.displayName;
  } else if (current.displayName === snap.displayName) {
    // unchanged since link — do not touch
  }

  if (
    snap.preferredCallName &&
    current.preferredCallName === booker &&
    snap.preferredCallName !== booker
  ) {
    patch.preferredCallName = snap.preferredCallName;
  } else if (current.preferredCallName === snap.preferredCallName) {
    // unchanged
  }

  if (current.nameKana === snap.nameKana || !snap.nameKana) {
    // ok
  } else if (current.nameKana === reservation.guestNameKana && snap.nameKana) {
    patch.nameKana = snap.nameKana;
  }

  if (snap.nameAliases != null && current.nameAliases === snap.nameAliases) {
    // unchanged
  } else if (current.nameAliases !== snap.nameAliases && snap.nameAliases) {
    const likelyFromLink =
      current.preferredCallName === booker || current.displayName === booker;
    if (likelyFromLink) patch.nameAliases = snap.nameAliases;
  }

  return patch;
}