import { listGuests } from "@/lib/repositories/guests";
import { levenshtein } from "./levenshtein";
import {
  namesLikelySame,
  normalizeEmail,
  normalizePersonName,
  normalizePhone,
} from "./name-normalize";

export type SimilarGuestWarning = {
  guestId: string;
  displayName: string;
  reason:
    | "name_exact_different_contact"
    | "name_similar_different_contact"
    | "kana_name_match"
    | "contact_match_different_name";
  detail: string;
};

export function findSimilarNameWarnings(
  bookerName: string,
  contactEmail: string | null,
  contactPhone: string | null,
  excludeGuestIds: string[] = [],
  guestNameKana: string | null = null,
): SimilarGuestWarning[] {
  const resName = normalizePersonName(bookerName);
  const resKana = normalizePersonName(guestNameKana ?? "");
  const email = normalizeEmail(contactEmail);
  const phone = normalizePhone(contactPhone);
  const warnings: SimilarGuestWarning[] = [];
  const seen = new Set<string>();

  function push(w: SimilarGuestWarning) {
    if (seen.has(w.guestId)) return;
    seen.add(w.guestId);
    warnings.push(w);
  }

  for (const guest of listGuests()) {
    if (excludeGuestIds.includes(guest.id)) continue;
    const gName = normalizePersonName(guest.displayName);
    const gEmail = normalizeEmail(guest.contactEmail);
    const gPhone = normalizePhone(guest.contactPhone);

    const emailMatch = Boolean(email && gEmail && email === gEmail);
    const phoneMatch = Boolean(phone && gPhone && phone === gPhone);

    if (
      (emailMatch || phoneMatch) &&
      resName !== gName &&
      !namesLikelySame(bookerName, guest.displayName)
    ) {
      push({
        guestId: guest.id,
        displayName: guest.displayName,
        reason: "contact_match_different_name",
        detail: emailMatch
          ? "同じメールの Guest がいますが氏名が異なります。同一人物か確認してください。"
          : "同じ電話番号の Guest がいますが氏名が異なります。同一人物か確認してください。",
      });
    }

    if (
      resKana &&
      (resKana === gName || namesLikelySame(guestNameKana ?? "", guest.displayName))
    ) {
      if (!emailMatch && !phoneMatch) {
        push({
          guestId: guest.id,
          displayName: guest.displayName,
          reason: "kana_name_match",
          detail: `予約かな「${guestNameKana}」が既存 Guest「${guest.displayName}」と読みが近いです。`,
        });
        continue;
      }
    }

    if (
      resName &&
      gName &&
      resName === gName &&
      (email && gEmail
        ? email !== gEmail
        : phone && gPhone
          ? phone !== gPhone
          : Boolean(email || gEmail || phone || gPhone))
    ) {
      push({
        guestId: guest.id,
        displayName: guest.displayName,
        reason: "name_exact_different_contact",
        detail: "同じ氏名の Guest がいますが、連絡先が異なります。別人の可能性を確認してください。",
      });
      continue;
    }

    if (resName && gName && resName !== gName && !namesLikelySame(bookerName, guest.displayName)) {
      const dist = levenshtein(resName, gName);
      if (dist > 0 && dist <= 2 && resName.length >= 2) {
        push({
          guestId: guest.id,
          displayName: guest.displayName,
          reason: "name_similar_different_contact",
          detail: `氏名が似ています（${guest.displayName}）。表記ゆれ・同姓同名の可能性があります。`,
        });
      }
    }
  }

  return warnings;
}