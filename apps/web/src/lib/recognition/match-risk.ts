import type { guests, reservations } from "@/db/schema";
import {
  contactsClearlyDifferent,
  namesLikelySame,
  namesMatchNormalized,
  normalizeEmail,
  normalizePhone,
} from "@/lib/resolution/name-normalize";

type Reservation = typeof reservations.$inferSelect;
type Guest = typeof guests.$inferSelect;

export type MatchRiskKind = "none" | "family_or_shared_contact" | "caution_normalized";

export type MatchRisk = {
  kind: MatchRiskKind;
  requireDeliberateConfirm: boolean;
  line: string | null;
};

export function assessMatchRisk(
  reservation: Reservation,
  guest: Guest,
  reasons: string[] = [],
): MatchRisk {
  const resEmail = normalizeEmail(reservation.contactEmail);
  const resPhone = normalizePhone(reservation.contactPhone);
  const gEmail = normalizeEmail(guest.contactEmail);
  const gPhone = normalizePhone(guest.contactPhone);

  const samePersonByIdentity =
    namesLikelySame(reservation.bookerName, guest.displayName) ||
    namesMatchNormalized(reservation.bookerName, guest.displayName) ||
    (reservation.guestNameKana &&
      (namesMatchNormalized(reservation.guestNameKana, guest.displayName) ||
        (guest.nameKana &&
          namesMatchNormalized(reservation.guestNameKana, guest.nameKana))));

  const emailMatch = Boolean(resEmail && gEmail && resEmail === gEmail);
  const phoneMatch = Boolean(resPhone && gPhone && resPhone === gPhone);

  const kanaExact =
    Boolean(reservation.guestNameKana?.trim()) &&
    Boolean(guest.nameKana?.trim()) &&
    reservation.guestNameKana!.trim() === guest.nameKana!.trim();

  if (emailMatch && kanaExact) {
    return { kind: "none", requireDeliberateConfirm: false, line: null };
  }

  if (emailMatch && samePersonByIdentity) {
    return { kind: "none", requireDeliberateConfirm: false, line: null };
  }

  const nameClose = samePersonByIdentity;
  const nameDifferent = !nameClose;

  const sameNameDiffContact =
    nameClose &&
    contactsClearlyDifferent(resEmail, resPhone, gEmail, gPhone);

  const diffNameSameContact = nameDifferent && (emailMatch || phoneMatch);

  if (sameNameDiffContact || diffNameSameContact) {
    return {
      kind: "family_or_shared_contact",
      requireDeliberateConfirm: true,
      line: "ご家族／別の方かも — 連絡先と名前の組み合わせを確認してください。",
    };
  }

  const onlyNormalized =
    reasons.includes("name_normalized") ||
    reasons.includes("kana_normalized");

  if (onlyNormalized && !emailMatch && !phoneMatch) {
    return {
      kind: "caution_normalized",
      requireDeliberateConfirm: true,
      line: "表記ゆれの可能性があります。慎重に確認してください。",
    };
  }

  const proxyHints =
    /代理|ご家族|秘書|配偶|代理予約|が予約/.test(reservation.notes ?? "") ||
    (/母|父/.test(reservation.notes ?? "") &&
      /代理|予約/.test(reservation.notes ?? ""));
  const bookerEqGuest = namesMatchNormalized(
    reservation.bookerName,
    guest.displayName,
  );
  if (proxyHints && bookerEqGuest) {
    return {
      kind: "caution_normalized",
      requireDeliberateConfirm: true,
      line: "代理予約の可能性があります。泊まる方本人か確認してください。",
    };
  }
  if (
    proxyHints &&
    !bookerEqGuest &&
    normalizeEmail(reservation.contactEmail) === normalizeEmail(guest.contactEmail)
  ) {
    return {
      kind: "family_or_shared_contact",
      requireDeliberateConfirm: true,
      line: `代理予約です。泊まる方は ${guest.preferredCallName?.trim() || guest.displayName} 様か確認してください。`,
    };
  }

  return {
    kind: "none",
    requireDeliberateConfirm: false,
    line: null,
  };
}