import type { guests, reservations } from "@/db/schema";
import {
  namesMatchNormalized,
  normalizeEmail,
  normalizePhone,
} from "@/lib/resolution/name-normalize";
import type { RepeatMatchReason } from "@/lib/recognition/match-reasons";

type Reservation = typeof reservations.$inferSelect;
type Guest = typeof guests.$inferSelect;

export function buildLinkReasons(
  reservation: Reservation,
  guest: Guest,
): RepeatMatchReason[] {
  const reasons: RepeatMatchReason[] = [];
  const resEmail = normalizeEmail(reservation.contactEmail);
  const gEmail = normalizeEmail(guest.contactEmail);
  const resPhone = normalizePhone(reservation.contactPhone);
  const gPhone = normalizePhone(guest.contactPhone);
  if (resEmail && gEmail && resEmail === gEmail) reasons.push("email_match");
  if (resPhone && gPhone && resPhone === gPhone) reasons.push("phone_match");
  if (reservation.bookerName.trim() === guest.displayName.trim()) {
    reasons.push("name_exact");
  }
  if (namesMatchNormalized(reservation.bookerName, guest.displayName)) {
    reasons.push("name_normalized");
  }
  if (
    reservation.guestNameKana &&
    guest.nameKana &&
    namesMatchNormalized(reservation.guestNameKana, guest.nameKana)
  ) {
    reasons.push("kana_exact");
  }
  return reasons;
}