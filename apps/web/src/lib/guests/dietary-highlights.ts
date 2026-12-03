import {
  buildDietaryPrepLabel,
  type DietaryCode,
} from "@/lib/dietary/catalog";
import { listGuestDietaryRestrictions } from "@/lib/repositories/guest-dietary";

export function dietaryHighlightLines(
  guestId: string | null | undefined,
): string[] {
  if (!guestId) return [];
  return listGuestDietaryRestrictions(guestId).map((d) =>
    buildDietaryPrepLabel(d.restrictionCode as DietaryCode, d.subjectWho),
  );
}