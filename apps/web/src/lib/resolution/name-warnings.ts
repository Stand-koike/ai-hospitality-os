import { listGuests } from "@/lib/repositories/guests";
import { levenshtein } from "./levenshtein";

function normalizeName(value: string): string {
  return value.trim().replace(/\s+/g, "");
}

export type SimilarGuestWarning = {
  guestId: string;
  displayName: string;
  reason: "name_exact_different_contact" | "name_similar_different_contact";
  detail: string;
};

export function findSimilarNameWarnings(
  bookerName: string,
  contactEmail: string | null,
  contactPhone: string | null,
  excludeGuestIds: string[] = [],
  guestNameKana: string | null = null,
): SimilarGuestWarning[] {
  const resName = normalizeName(bookerName);
  const resKana = normalizeName(guestNameKana ?? "");
  const email = (contactEmail ?? "").trim().toLowerCase();
  const phone = (contactPhone ?? "").replace(/\D/g, "");
  const warnings: SimilarGuestWarning[] = [];

  for (const guest of listGuests()) {
    if (excludeGuestIds.includes(guest.id)) continue;
    const gName = normalizeName(guest.displayName);
    const gEmail = (guest.contactEmail ?? "").trim().toLowerCase();
    const gPhone = (guest.contactPhone ?? "").replace(/\D/g, "");

    const emailDiff = email && gEmail ? email !== gEmail : false;
    const phoneDiff = phone && gPhone ? phone !== gPhone : Boolean(phone || gPhone);

    if (
      resKana &&
      gName &&
      (resKana === gName || resKana === normalizeName(guest.displayName))
    ) {
      if (phoneDiff || emailDiff || (!phone && !gPhone)) {
        warnings.push({
          guestId: guest.id,
          displayName: guest.displayName,
          reason: "name_similar_different_contact",
          detail: `予約かな「${guestNameKana}」が既存 Guest「${guest.displayName}」と一致する可能性があります。`,
        });
        continue;
      }
    }

    if (resName && gName && resName === gName && (emailDiff || phoneDiff)) {
      warnings.push({
        guestId: guest.id,
        displayName: guest.displayName,
        reason: "name_exact_different_contact",
        detail: "同じ氏名の Guest がいますが、連絡先が異なります。別人の可能性を確認してください。",
      });
      continue;
    }

    if (resName && gName && resName !== gName) {
      const dist = levenshtein(resName, gName);
      if (dist > 0 && dist <= 2 && resName.length >= 2 && (emailDiff || phoneDiff || (!email && !gEmail))) {
        warnings.push({
          guestId: guest.id,
          displayName: guest.displayName,
          reason: "name_similar_different_contact",
          detail: `氏名が似ています（${guest.displayName}）。同姓同名・表記ゆれの可能性があります。`,
        });
      }
    }
  }

  return warnings;
}