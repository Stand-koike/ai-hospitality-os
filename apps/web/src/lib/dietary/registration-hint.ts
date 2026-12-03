import {
  guessDietaryFromFreeText,
  type DietaryCode,
} from "@/lib/dietary/catalog";
import {
  allergyRegistrationHint,
  type AllergyRegistrationHint,
} from "@/lib/allergies/registration-hint";
import { guessAllergenFromFreeText } from "@/lib/allergies/catalog";
import { isExactAllergyNegationOnly } from "@/lib/moments/safety";

export type DietaryRegistrationHint = {
  message: string;
  guessedCode: DietaryCode | null;
};

const DIETARY_MSG = "食事の制限ならチェックで登録";

export function dietaryRegistrationHint(text: string): DietaryRegistrationHint | null {
  if (isExactAllergyNegationOnly(text)) return null;
  const code = guessDietaryFromFreeText(text);
  if (!code) return null;
  return { message: DIETARY_MSG, guessedCode: code };
}

export type MemoCaptureHints = {
  allergy: AllergyRegistrationHint | null;
  dietary: DietaryRegistrationHint | null;
};

function hintBlockedByPreferenceTag(text: string): boolean {
  return /（本人の好み）|\(本人の好み\)|アレルギーではない/u.test(text);
}

export function memoCaptureHints(text: string): MemoCaptureHints {
  const t = text.trim();
  if (hintBlockedByPreferenceTag(t)) {
    return { allergy: null, dietary: null };
  }
  if (/アレルギー|アナフィラキシー/i.test(t)) {
    const allergy = allergyRegistrationHint(text);
    return { allergy, dietary: null };
  }
  const dietaryCode = guessDietaryFromFreeText(text);
  if (dietaryCode) {
    return {
      allergy: null,
      dietary: dietaryRegistrationHint(text),
    };
  }
  if (/豚肉|ぶたにく|ハラール|ベジタリアン|禁酒|牛肉.{0,6}食べ/i.test(t)) {
    const dietary = dietaryRegistrationHint(text);
    if (dietary) return { allergy: null, dietary };
  }
  const allergy = allergyRegistrationHint(text);
  if (allergy) return { allergy, dietary: null };
  if (/.{1,16}(?:不可|ＮＧ|NG|×)/iu.test(t)) {
    const g = guessAllergenFromFreeText(t);
    if (g) {
      return {
        allergy: {
          message: "アレルギーならチェックで登録",
          guessedCode: g,
          guessedSeverity: "unknown",
        },
        dietary: null,
      };
    }
  }
  return { allergy: null, dietary: null };
}