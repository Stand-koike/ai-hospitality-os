import type { guests } from "@/db/schema";
import {
  buildIdentitySnapshot,
  type IdentitySnapshot,
  identityChanged,
  parseIdentitySnapshot,
} from "./identity-snapshot";

export type GuestStateSnapshot = {
  displayName: string;
  nameKana: string | null;
  nameAliases: string | null;
  preferredCallName: string | null;
};

export type ReservationLinkSnapshot = {
  reservation: IdentitySnapshot;
  guest?: GuestStateSnapshot;
  guestAfterLink?: GuestStateSnapshot;
  linkedAt?: string;
};

export function captureGuestState(guest: typeof guests.$inferSelect): GuestStateSnapshot {
  return {
    displayName: guest.displayName,
    nameKana: guest.nameKana,
    nameAliases: guest.nameAliases,
    preferredCallName: guest.preferredCallName,
  };
}

export function serializeLinkSnapshot(s: ReservationLinkSnapshot): string {
  return JSON.stringify(s);
}

export function parseLinkSnapshot(raw: string | null): ReservationLinkSnapshot | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as ReservationLinkSnapshot | IdentitySnapshot;
    if ("reservation" in parsed && parsed.reservation) {
      return parsed as ReservationLinkSnapshot;
    }
    return { reservation: parsed as IdentitySnapshot };
  } catch {
    return null;
  }
}

export function reservationIdentityFromRow(row: {
  bookerName: string;
  guestNameKana: string | null;
  contactEmail: string | null;
  contactPhone: string | null;
}): IdentitySnapshot {
  return buildIdentitySnapshot({
    bookerName: row.bookerName,
    guestNameKana: row.guestNameKana,
    contactEmail: row.contactEmail,
    contactPhone: row.contactPhone,
  });
}

export { identityChanged, parseIdentitySnapshot };