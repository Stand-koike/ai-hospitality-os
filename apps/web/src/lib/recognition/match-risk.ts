import type { guests, reservations } from "@/db/schema";
import {
  contactsClearlyDifferent,
  namesLikelySame,
  normalizeEmail,
  normalizePhone,
} from "@/lib/resolution/name-normalize";

type Reservation = typeof reservations.$inferSelect;
type Guest = typeof guests.$inferSelect;

export type MatchRiskKind = "none" | "family_or_shared_contact";

export type MatchRisk = {
  kind: MatchRiskKind;
  requireDeliberateConfirm: boolean;
  line: string | null;
};

export function assessMatchRisk(
  reservation: Reservation,
  guest: Guest,
): MatchRisk {
  const resEmail = normalizeEmail(reservation.contactEmail);
  const resPhone = normalizePhone(reservation.contactPhone);
  const gEmail = normalizeEmail(guest.contactEmail);
  const gPhone = normalizePhone(guest.contactPhone);

  const nameClose = namesLikelySame(
    reservation.bookerName,
    guest.displayName,
  );
  const nameDifferent = !nameClose;
  const emailMatch = Boolean(resEmail && gEmail && resEmail === gEmail);
  const phoneMatch = Boolean(resPhone && gPhone && resPhone === gPhone);

  const sameNameDiffContact =
    nameClose &&
    contactsClearlyDifferent(resEmail, resPhone, gEmail, gPhone);

  const diffNameSameContact =
    nameDifferent && (emailMatch || phoneMatch);

  if (sameNameDiffContact || diffNameSameContact) {
    return {
      kind: "family_or_shared_contact",
      requireDeliberateConfirm: true,
      line: "ご家族／別の方かも — 連絡先または名前が食い違っています。慎重に確認してください。",
    };
  }

  return {
    kind: "none",
    requireDeliberateConfirm: false,
    line: null,
  };
}