import {
  freeTextMayMentionAllergy,
  guessAllergenFromFreeText,
  type AllergenCode,
} from "@/lib/allergies/catalog";
import { isExactAllergyNegationOnly } from "@/lib/moments/safety";

export type AllergyRegistrationHint = {
  message: string;
  guessedCode: AllergenCode | null;
  guessedSeverity: "unknown";
};

const HINT_MESSAGE = "アレルギーならチェックで登録";

export function allergyRegistrationHint(text: string): AllergyRegistrationHint | null {
  if (isExactAllergyNegationOnly(text)) return null;
  if (!freeTextMayMentionAllergy(text)) return null;
  return {
    message: HINT_MESSAGE,
    guessedCode: guessAllergenFromFreeText(text),
    guessedSeverity: "unknown",
  };
}

/** @deprecated verify legacy name */
export function saveHintForText(text: string): string | null {
  const h = allergyRegistrationHint(text);
  return h ? h.message : null;
}