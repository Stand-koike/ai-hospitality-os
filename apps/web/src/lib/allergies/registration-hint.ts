import {
  freeTextMaySuggestAllergyCheck,
  guessAllergenFromFreeText,
  guessSeverityFromLegacyText,
  type AllergenCode,
} from "@/lib/allergies/catalog";
import { isExactAllergyNegationOnly } from "@/lib/moments/safety";

export type AllergyRegistrationHint = {
  message: string;
  guessedCode: AllergenCode | null;
  guessedSeverity: "life" | "symptoms" | "unknown";
};

const HINT_MESSAGE = "アレルギーならチェックで登録";

function hintBlockedByPreferenceTag(text: string): boolean {
  return /（本人の好み）|\(本人の好み\)|アレルギーではない/u.test(text);
}

export function allergyRegistrationHint(text: string): AllergyRegistrationHint | null {
  if (hintBlockedByPreferenceTag(text)) return null;
  if (isExactAllergyNegationOnly(text)) return null;
  if (!freeTextMaySuggestAllergyCheck(text)) return null;
  return {
    message: HINT_MESSAGE,
    guessedCode: guessAllergenFromFreeText(text),
    guessedSeverity: guessSeverityFromLegacyText(text),
  };
}

/** @deprecated verify legacy name */
export function saveHintForText(text: string): string | null {
  const h = allergyRegistrationHint(text);
  return h ? h.message : null;
}