import {
  hasConfirmedNoAllergies,
  listGuestAllergies,
} from "@/lib/repositories/guest-allergies";

export const ALLERGY_UNCONFIRMED_PREP_LABEL =
  "アレルギー未確認 — 到着時に伺ってチェック欄へ";

export const ALLERGY_UNCONFIRMED_SOURCE = "allergy-unconfirmed";

export function needsAllergyCheckAtArrival(guestId: string): boolean {
  const active = listGuestAllergies(guestId, { includeUnlinkReview: false });
  if (active.length > 0) return false;
  if (hasConfirmedNoAllergies(guestId)) return false;
  return true;
}