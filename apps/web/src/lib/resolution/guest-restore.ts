import type { guests, reservations } from "@/db/schema";
import { namesMatchNormalized } from "./name-normalize";
import type { GuestStateSnapshot } from "./link-snapshot";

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

  const booker = reservation.bookerName.trim();
  const written = afterLink ?? null;
  const ownGuestReservation =
    namesMatchNormalized(booker, snap.displayName) ||
    namesMatchNormalized(booker, snap.preferredCallName ?? "");
  const mislinkReservation = !ownGuestReservation;

  const fieldEq = (
    key: keyof GuestStateSnapshot,
    cur: string | null | undefined,
  ) => {
    if (!written) return cur === booker || cur === reservation.guestNameKana;
    return cur === written[key as keyof GuestStateSnapshot];
  };

  if (mislinkReservation) {
    if (written && fieldEq("displayName", current.displayName)) {
      patch.displayName = snap.displayName;
    } else if (
      !written &&
      snap.displayName !== booker &&
      current.displayName === booker
    ) {
      patch.displayName = snap.displayName;
    }
  } else if (written && written.displayName !== snap.displayName) {
    if (current.displayName === written.displayName) {
      patch.displayName = snap.displayName;
    }
  }

  if (written) {
    const wroteCall = written.preferredCallName?.trim() || booker;
    if (
      current.preferredCallName === written.preferredCallName ||
      current.preferredCallName === wroteCall
    ) {
      patch.preferredCallName =
        snap.preferredCallName?.trim() || snap.displayName;
    }
  } else if (
    snap.preferredCallName &&
    current.preferredCallName === booker &&
    snap.preferredCallName !== booker
  ) {
    patch.preferredCallName = snap.preferredCallName;
  }

  if (written && fieldEq("nameKana", current.nameKana) && snap.nameKana) {
    patch.nameKana = snap.nameKana;
  } else if (current.nameKana === reservation.guestNameKana && snap.nameKana) {
    patch.nameKana = snap.nameKana;
  }

  if (written && fieldEq("nameAliases", current.nameAliases) && snap.nameAliases != null) {
    patch.nameAliases = snap.nameAliases;
  } else if (current.nameAliases !== snap.nameAliases && snap.nameAliases) {
  const likelyFromLink =
      current.preferredCallName === booker || current.displayName === booker;
    if (likelyFromLink) patch.nameAliases = snap.nameAliases;
  }

  return patch;
}