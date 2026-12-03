import {
  allergenCodesImpliedByText,
  freeTextMayMentionAllergy,
  guessAllergenFromFreeText,
} from "@/lib/allergies/catalog";

const PREFERENCE_BLOCK =
  /（本人の好み）|\(本人の好み\)|アレルギーではない/u;

const ALLERGY_MIGRATION_TRIGGERS =
  /アレルギー|ＮＧ|NG|不可|ダメ|だめ|食べられない|命に関わ|重度/u;

const SYMPTOM_WORDS =
  /かゆみ?|痒み?|腹れ|腫れ|唇が|下痢|気持ち悪|吐き気|息苦し|じんましん|蕁麻疹|蕁麻/u;

function hasAllergenMention(text: string): boolean {
  const t = text.trim();
  if (!t) return false;
  if (guessAllergenFromFreeText(t)) return true;
  return allergenCodesImpliedByText(t).size > 0;
}

/** カテゴリ問わず、移し替え待ち候補の自由文 */
export function freeTextNeedsAllergyMigration(text: string): boolean {
  const s = text.trim();
  if (!s || PREFERENCE_BLOCK.test(s)) return false;
  if (!hasAllergenMention(s)) return false;
  if (ALLERGY_MIGRATION_TRIGGERS.test(s)) return true;
  if (SYMPTOM_WORDS.test(s)) return true;
  return false;
}

/** 文章アレルギー記録の移し替え待ち（構造化へ） */
export function isMixedLegacyAllergySentence(summary: string): boolean {
  const s = summary.trim();
  if (!freeTextMayMentionAllergy(s)) return false;
  if (/、|，/.test(s) && /(なし|ない|除く|以外)/u.test(s)) return true;
  if (
    /(子ども|本人|同行|代表)/u.test(s) &&
    /(アレルギー|アナフィ|重度|命に)/u.test(s)
  ) {
    return true;
  }
  return false;
}

export function momentNeedsAllergyMigration(moment: {
  categoryId: string;
  summary: string;
}): boolean {
  if (moment.categoryId === "health_allergy") return true;
  if (isMixedLegacyAllergySentence(moment.summary)) return true;
  return freeTextNeedsAllergyMigration(moment.summary);
}

export function timelineBodyNeedsAllergyMigration(body: string): boolean {
  return freeTextNeedsAllergyMigration(body);
}