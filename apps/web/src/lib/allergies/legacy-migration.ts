import { freeTextMayMentionAllergy } from "@/lib/allergies/catalog";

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
  if (moment.categoryId === "avoid_dislikes") {
    const s = moment.summary.trim();
    if (/苦手|好み|避け/i.test(s) && !/アレルギー|アナフィ|重度|命に|症状/u.test(s)) {
      return false;
    }
    return freeTextMayMentionAllergy(s);
  }
  return false;
}