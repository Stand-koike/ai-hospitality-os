import type { guestMoments } from "@/db/schema";

const NEGATION_HARD = /ではない|ではなく|じゃない|ではありません/;
const NEGATION_SOFT = /ない|なし/;
const ALLERGY_PHRASE_SAFE = /アレルギー(なし|ない|はない|無し)/;
const ALLERGY_CAVEAT = /アレルギー(はない|なし).*(可|少量|わずか)/;
const TEMPORAL_OK =
  /以前は.{0,24}(だった|でした).*(今は|現在は).*(大丈夫|問題なし|食べられる)|今は大丈夫|以前はアレルギーでしたが/;

const PREFERENCE =
  /好き|大好き|本人の好み|が好み|好みで|の好み|得意料理|よく注文/;

const ALLERGY_WORDS =
  /アレルギー|アナフィラキシー|じんましん|蕁麻疹|食物アレルギー|そば|甲殻類|エビ|カニ|落花生|小麦|卵|くるみ|ナッツ|ごま|大豆|果物|ピーナッツ/;
const SYMPTOM =
  /じんましん|蕁麻疹|アナフィラキシー|呼吸苦|アレルギー|かゆ|痒|腫れ|息苦しい|蕁麻疹/;

/** 単独の「乳」など1文字キーワードは除外 */
function hasAllergyKeyword(text: string): boolean {
  if (/乳製品|牛乳|乳糖|乳アレルギー/.test(text)) return true;
  if (/\b乳\b|乳[^製品牛乳糖]/u.test(text) && text.length > 2) {
    return /乳/.test(text) && !/^乳$/u.test(text.trim());
  }
  if (ALLERGY_WORDS.test(text)) return true;
  return SYMPTOM.test(text);
}

type Moment = typeof guestMoments.$inferSelect;

export function isNegatedSafety(summary: string): boolean {
  const s = summary.trim();
  if (TEMPORAL_OK.test(s)) return true;
  if (ALLERGY_CAVEAT.test(s)) return false;
  if (/アレルギーではないが|アレルギーではないけど|アレルギーではなく/.test(s)) {
    return true;
  }
  if (/出さない|提供しない|避ける|食べない/.test(s)) return false;
  if (ALLERGY_PHRASE_SAFE.test(s)) return true;
  if (NEGATION_HARD.test(s)) return true;
  if (NEGATION_SOFT.test(s) && ALLERGY_WORDS.test(s) && !SYMPTOM.test(s)) {
    return true;
  }
  return false;
}

export function isFoodPreferenceOnly(summary: string): boolean {
  const s = summary.trim();
  if (PREFERENCE.test(s) && !hasAllergyKeyword(s) && !SYMPTOM.test(s)) {
    return true;
  }
  return false;
}

export function isSafetyMoment(m: Moment): boolean {
  if (m.unlinkReview === 1) return false;
  const s = m.summary.trim();
  if (isNegatedSafety(s)) return false;
  if (m.categoryId === "food_drink" && isFoodPreferenceOnly(s)) return false;
  if (m.categoryId === "health_allergy") {
    return !isNegatedSafety(s);
  }
  if (
    m.categoryId === "avoid_dislikes" ||
    m.categoryId === "food_drink" ||
    m.categoryId === "other_notable"
  ) {
    return hasAllergyKeyword(s) || SYMPTOM.test(s);
  }
  return false;
}

export function safetySubjectPrefix(
  m: Pick<Moment, "subjectWho"> | { subjectWho?: string | null },
): string {
  const who = m.subjectWho?.trim();
  if (!who || who === "代表者" || who === "不明") return "";
  const normalized = who.startsWith("（") ? who : `（${who}）`;
  return normalized.endsWith("）") ? normalized : `${normalized}）`;
}

/** 提供回避ラベル用 — 出さない文から食材名を抽出 */
export function extractAvoidFoodLabel(summary: string): string {
  const s = summary.trim();
  const m = s.match(
    /(?:エビ|えび|蟹|カニ|かに|甲殻類|そば|落花生|ピーナッツ|卵|くるみ|ナッツ|ごま|大豆|小麦|乳製品|牛乳|果物)/u,
  );
  if (m) return m[0];
  if (/出さない|提供しない/.test(s)) {
    const stripped = s
      .replace(/[。、].*$/, "")
      .replace(/(は|を|が)?(出さない|提供しない|避ける).*$/, "")
      .trim();
    if (stripped.length >= 2 && stripped.length <= 24) return stripped;
  }
  return s.slice(0, 40);
}