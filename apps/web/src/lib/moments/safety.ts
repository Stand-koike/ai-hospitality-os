import type { guestMoments } from "@/db/schema";

const NEGATION_HARD = /ではない|ではなく|じゃない|ではありません/;
const NEGATION_SOFT = /ない|なし/;
const ALLERGY_PHRASE_SAFE = /アレルギー(なし|ない|はない|無し)/;
const ALLERGY_CAVEAT = /アレルギー(はない|なし).*(可|少量|わずか)/;

const ALLERGY_WORDS =
  /アレルギー|アナフィラキシー|じんましん|蕁麻疹|食物アレルギー|そば|甲殻類|エビ|カニ|落花生|小麦|乳/;
const SYMPTOM = /じんましん|蕁麻疹|アナフィラキシー|呼吸苦|アレルギー/;

type Moment = typeof guestMoments.$inferSelect;

export function isNegatedSafety(summary: string): boolean {
  const s = summary.trim();
  if (ALLERGY_CAVEAT.test(s)) return false;
  if (/出さない|提供しない|避ける|食べない/.test(s)) return false;
  if (ALLERGY_PHRASE_SAFE.test(s)) return true;
  if (NEGATION_HARD.test(s)) return true;
  if (NEGATION_SOFT.test(s) && ALLERGY_WORDS.test(s) && !/じんましん|蕁麻疹/.test(s)) {
    return true;
  }
  return false;
}

export function isSafetyMoment(m: Moment): boolean {
  if (isNegatedSafety(m.summary)) return false;
  if (m.categoryId === "health_allergy") return true;
  if (
    m.categoryId === "avoid_dislikes" ||
    m.categoryId === "food_drink" ||
    m.categoryId === "other_notable"
  ) {
    return ALLERGY_WORDS.test(m.summary) || SYMPTOM.test(m.summary);
  }
  return false;
}

export function safetySubjectPrefix(
  m: Pick<Moment, "subjectWho"> | { subjectWho?: string | null },
): string {
  const who = m.subjectWho?.trim();
  if (!who || who === "代表者" || who === "不明") return "";
  return `（${who}）`;
}