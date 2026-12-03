import type { GuestAllergyRow } from "@/lib/repositories/guest-allergies";
import { legacyTextFullyCoveredByStructured } from "@/lib/allergies/legacy-requirements";

export function legacyMomentCoveredByStructuredAllergies(
  allergies: GuestAllergyRow[],
  summary: string,
  subjectWho: string | null | undefined,
): boolean {
  return legacyTextFullyCoveredByStructured(allergies, summary, subjectWho);
}