import { expandAllergenCodes, guessAllergenFromFreeText } from "@/lib/allergies/catalog";
import type { GuestAllergyRow } from "@/lib/repositories/guest-allergies";

function subjectKey(who: string | null | undefined): string {
  const w = who?.trim();
  if (!w || w === "代表者" || w === "不明") return "本人";
  return w;
}

export function legacyMomentCoveredByStructuredAllergies(
  allergies: GuestAllergyRow[],
  summary: string,
  subjectWho: string | null | undefined,
): boolean {
  const guessed = guessAllergenFromFreeText(summary);
  if (!guessed) return false;
  const who = subjectKey(subjectWho);
  const targetCodes = new Set(
    expandAllergenCodes(guessed).map((e) => e.code),
  );
  if (guessed === "koukaku") {
    targetCodes.add("ebi");
    targetCodes.add("kani");
    targetCodes.add("koukaku");
  }
  return allergies.some((a) => {
    if (a.deletedAt) return false;
    if (subjectKey(a.subjectWho) !== who) return false;
    const code = a.allergenCode ?? "other";
    if (targetCodes.has(code as typeof guessed)) return true;
    return expandAllergenCodes(code).some((e) => targetCodes.has(e.code));
  });
}