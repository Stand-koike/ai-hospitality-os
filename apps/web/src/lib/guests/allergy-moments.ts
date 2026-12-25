import { isClearNegationAvoidText } from "@/lib/avoid/validate-input";
import { getCategoryDef } from "@/lib/moments/categories";
import { listMomentsForGuest } from "@/lib/repositories/moments";

const ALLERGY_TERMS = ["アレルギー", "アナフィラキシー"] as const;
const CAUTION_PHRASES = ["念のため", "要確認", "確認して", "確認が必要", "注意"];

export function textMentionsAllergy(text: string | null | undefined): boolean {
  if (!text) return false;
  return ALLERGY_TERMS.some((term) => text.includes(term));
}

/**
 * 文全体がアレルギーの否定（「くるみアレルギーはない」等）かどうか。
 * 「〜はないが念のため確認」のように注意を含む文は、否定として扱わず安全側に残す。
 */
export function isNegatedAllergyText(text: string | null | undefined): boolean {
  const t = (text ?? "").trim();
  if (!t) return false;
  if (isClearNegationAvoidText(t)) return true;
  if (CAUTION_PHRASES.some((p) => t.includes(p))) return false;
  if (/アレルギー(あり|がある|持ち|の疑い|疑い|症状)/.test(t)) return false;
  return /アレルギー(は|が)?(ない|なし|ではない|ではありません|ありません|無い)/.test(
    t,
  );
}

export type AllergyMoment = {
  id: string;
  summary: string;
  categoryId: string;
  categoryLabel: string;
  subjectWho: string | null;
  recordedAt: string;
};

/**
 * カテゴリ付き記録（時系列メモは含まない）のうち、アレルギーの語があり
 * 否定文でないものを返す。元の記録は元のカテゴリに残したまま、表示側でだけ使う。
 */
export function listAllergyMomentsForGuest(guestId: string): AllergyMoment[] {
  return listMomentsForGuest(guestId)
    .filter((m) => m.visibility === "normal" && m.unlinkReview === 0)
    .filter((m) => {
      const text = [m.summary, m.detail].filter(Boolean).join(" ");
      return textMentionsAllergy(text) && !isNegatedAllergyText(text);
    })
    .map((m) => ({
      id: m.id,
      summary: m.summary,
      categoryId: m.categoryId,
      categoryLabel: getCategoryDef(m.categoryId)?.label ?? m.categoryId,
      subjectWho: m.subjectWho,
      recordedAt: m.recordedAt,
    }));
}
