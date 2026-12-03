import type { guestMoments } from "@/db/schema";
import { normalizeSafetyText } from "./safety-text";
import { allergyRegistrationHint } from "@/lib/allergies/registration-hint";
import { freeTextNeedsAllergyMigration } from "@/lib/allergies/legacy-migration";

type Moment = typeof guestMoments.$inferSelect;

/** Round 17: 【安全】・要確認は構造化アレルギーのみ。自由文は判定しない。 */
const FREE_TEXT_OFFICIAL_SAFETY = false;

const PREFERENCE =
  /好き|大好き|好む|本人の好み|が好み|好みで|の好み|よく頼む|よく注文|希望|苦手/;

/** 照合は {@link norm} 後の文面を前提（カタカナ→ひらがな・NFKC） */
const SEVERE_CORE =
  /えぴぺん|epipen|あなふぃらきしー|anaphylaxis|救急車?|救急搬送|しょっく症状|呼吸が苦しい|呼吸困難|呼吸が苦しく|息が(苦|でき|つま)|じんましん|蕁麻疹|喘息発作|息苦しい|唇が腫れ|顔が腫れ|severe\s+allerg|anaphylax/u;

const LIFE_THREAT_FOOD =
  /命に関わ|命にかかわ|命に関わる/u;

const CLAUSE_EXCEPTION =
  /ただし|けれど|けど|が、|でも|除く|を除く|以外|except|ただ|,/u;

const POLITE_NEGATION_TAIL =
  /(?:とのこと|本人申告|自己申告|です|であります)[。．.\s]*$/u;

/** 救急箱は重度マーカーから除外（救急のみは SEVERE_CORE に残す） */
const FIRST_AID_KIT = /救急箱/u;

const THROAT_SEVERE = /(喉|のど).{0,6}(いがいが|イガイガ|腫れ)/u;

const FOOD_SEVERE_AVOID =
  /(卵|たまご|牛乳|ぎゅうにゅう|小麦|こむぎ|そば|さば|サバ|なっつ|くるみ|ぴーなっつ|乳製品|えび|かに|甲殻類|ちーず).{0,22}(一切だめ|一切食べられない|食べられない|食べられません)/u;

const ALLERGY_EXPLICIT =
  /あれるぎー|えぴぺん|あなふぃらきしー|じんましん|蕁麻疹|喘息|息苦しい|口がかゆ|かゆくなる|唇が腫れ/u;

const AVOID_STRONG =
  /一切だめ|食べられない|食べられません/u;

const MILD_SYMPTOM =
  /おなかを壊す|気持ち悪くなる|気持ち悪い|腹痛|下痢|吐き気|蕁麻疹|じんましん|発疹|息苦しい|かゆい|かゆくなる/u;

const FOOD_TOKEN = /[\p{Script=Han}々]{1,12}(?=(で|を|は|が))/u;

const SEVERE_NEGATION =
  /(えぴぺん|epipen).{0,12}(不要|いらない|持っていない|必携でない)|重度(の|な)?あれるぎー(はない|ではない|ではありません)/u;

const FOOD_ALLERGY_CTX_BASE =
  /あれるぎー|えぴ|あなふぃ|甲殻|そば|さば|サバ|卵|たまご|牛乳|ぎゅうにゅう|小麦|こむぎ|なっつ|ぴーなっつ|蟹|カニ|えび|くるみ|乳製品|ちーず|落花生|ピーナッツ|ごま|大豆|果物|魚|さかな|いか|海老|ごま油|sesame|fish|lobster|soy|shellfish|peanut|buckwheat|wheat|milk|egg|shrimp|crab|kiwi|いくら|貝類|貝|あさり|しじみ/u;

/** 「関わる」「静かに」等への誤ヒットを避けつつ、かに（蟹）文脈を拾う */
function foodAllergyCtx(normalized: string): boolean {
  if (FOOD_ALLERGY_CTX_BASE.test(normalized)) return true;
  if (!/かに/u.test(normalized)) return false;
  if (/静かに/u.test(normalized)) return false;
  if (/(?:命に)?関わ/u.test(normalized) && !/(?:蟹|カニ|甲殻)/u.test(normalized)) {
    return false;
  }
  return true;
}

const NON_ALLERGY_SEVERE_TOPIC =
  /腰痛|難聴|持病|入院|手術|癌|がん|糖尿病|高血圧/u;

/** 全文が「特にアレルギーなし」宣言のみのとき（本人申告は括弧内の注記として扱う） */

const EMERGENCY_VISIT_NON_FOOD = /救急車で来館/u;

const SHORT_FOOD_AVOID =
  /(卵|たまご|なっつ|ナッツ|甲殻類|貝類|かいるい|いくら|貝|あさり|しじみ|牡蠣|帆立|そば|さば|牛乳|ぎゅうにゅう|えび|かに|くるみ|小麦|こむぎ|落花生|ピーナッツ|乳製品|ごま|大豆).{0,10}(ng|ＮＧ|不可|だめ|ダメ|抜き|[×✖Ｘx])|そば抜き|牛乳でおなかを壊す|牛乳でお腹を壊す/u;

const ENGLISH_FOOD_WORD =
  /shrimp|crab|shellfish|peanut|peanuts|nuts?|egg|milk|wheat|buckwheat|sesame|fish|lobster|soy|kiwi/iu;

const ENGLISH_ALLERGY_SEVERE =
  /(shrimp|crab|shellfish|peanut|peanuts|nuts?|egg|milk|wheat|buckwheat|sesame|fish|lobster|soy|kiwi).{0,32}(allergy|allergic|severe|anaphylaxis|swell)|(allergy|allergic|severe|anaphylaxis).{0,32}(shrimp|crab|shellfish|peanut|peanuts|nuts?|egg|milk|wheat|buckwheat|sesame|fish|lobster|soy|kiwi)/iu;

const SAFETY_SUMMARY_FALSE_POSITIVE =
  /soy\s+latte|ごま油の香り|魚が好き|カニは食べられない[（(]本人の好み[）)]|重度の腰痛/u;

/** 生もの等・症状なしの通常苦手（要確認にしない） */
const RAW_AVOID_WITHOUT_SYMPTOM =
  /^生ものは食べられない|^なまものは食べられない/u;

function norm(summary: string): string {
  return normalizeSafetyText(summary);
}

function stripDeclarationOnlyParens(text: string): string {
  return text
    .replace(/[（(]\s*(?:本人|自己)申告\s*[）)]/gu, "")
    .replace(/[（(]電話で本人申告[）)]/gu, "")
    .trim();
}

/** 否定宣言だけではない（例外句・食物・症状が残る） */
export function hasParenExceptAllergen(summary: string): boolean {
  for (const m of summary.matchAll(/[（(]([^）)]+)[）)]/gu)) {
    const inside = norm(m[1] ?? "");
    if (/(?:除く|以外)/u.test(inside) && foodAllergyCtx(inside)) {
      return true;
    }
  }
  return false;
}

function summaryHasResidualAllergySignal(summary: string): boolean {
  const raw = summary.trim();
  if (!raw) return false;
  if (hasParenExceptAllergen(raw)) return true;
  const n = norm(raw);
  if (CLAUSE_EXCEPTION.test(raw) || CLAUSE_EXCEPTION.test(n)) return true;
  const parts = raw.split(/[、。,]/).map((p) => p.trim()).filter(Boolean);
  if (parts.length > 1) {
    for (let i = 1; i < parts.length; i++) {
      const pn = norm(parts[i]!);
      if (
        foodAllergyCtx(pn) ||
        MILD_SYMPTOM.test(pn) ||
        hasShortFoodAllergyAvoidMarker(parts[i]!) ||
        /飲めない|食べられない|無理|ng|不可|かゆ/u.test(pn)
      ) {
        return true;
      }
    }
  }
  const afterLead = raw.replace(
    /^[^、。,]*?あれるぎー[^、。,]*?(?:ない|なし|特にない)[^、。,]*[、。,]\s*/u,
    "",
  );
  if (afterLead.length >= 2 && afterLead !== raw) {
    const an = norm(afterLead);
    if (
      foodAllergyCtx(an) ||
      MILD_SYMPTOM.test(an) ||
      hasShortFoodAllergyAvoidMarker(afterLead) ||
      /飲めない|食べられない|無理|ng|不可|かゆ/u.test(an)
    ) {
      return true;
    }
  }
  return false;
}

function isPureAllergyNegationWholeString(summary: string): boolean {
  let t = stripDeclarationOnlyParens(summary.trim());
  t = t.replace(POLITE_NEGATION_TAIL, "").trim();
  const n = norm(t);
  const en = t.normalize("NFKC").toLowerCase();
  const patterns: RegExp[] = [
    /^特にあ?あれるぎーなし\.?$/u,
    /^あ?あれるぎーなし\.?$/u,
    /^あれるぎーは特にない\.?$/u,
    /^あれるぎーはない\.?$/u,
    /^あれるぎーはありません\.?$/u,
    /^あれるぎーは特にないとのこと\.?$/u,
    /^あれるぎーなしとのこと\.?$/u,
    /^食物あれるぎーはありません\.?$/u,
    /^食物あれるぎーなし\.?$/u,
    /^特にあれるぎーはないです\.?$/u,
    /^特にあれるぎーはない\.?$/u,
    /^特にあれるぎーはないとのこと\.?$/u,
    /^no\s+known\s+allergies?\.?$/iu,
    /^no\s+allergies?\.?$/iu,
    /^たまごあれるぎーなし\.?$/u,
    /^卵あれるぎーなし\.?$/u,
  ];
  return patterns.some((re) => re.test(n) || re.test(en));
}

function hasAllergenContent(summary: string): boolean {
  const n = norm(summary);
  if (foodAllergyCtx(n) || hasShortFoodAllergyAvoidMarker(summary)) {
    return true;
  }
  if (/重度|重症|severe|唇が腫れ|あれるぎー/u.test(n)) return true;
  if (LIFE_THREAT_FOOD.test(n)) {
    return lifeThreatWithFoodInSameSentence(n);
  }
  return false;
}

function englishAllergyMarker(summary: string): boolean {
  const hay = summary.trim().normalize("NFKC").toLowerCase();
  if (ENGLISH_ALLERGY_SEVERE.test(hay)) return true;
  if (
    ENGLISH_FOOD_WORD.test(hay) &&
    /throat|swell|swelling|anaphylax/u.test(hay)
  ) {
    return true;
  }
  return false;
}

export function hasShortFoodAllergyAvoidMarker(summary: string): boolean {
  const n = norm(summary);
  if (OPERATIONAL_AVOID_ONLY.test(n)) return false;
  if (dietaryRestrictionConfirmLabel(summary)) return false;
  if (SHORT_FOOD_AVOID.test(n)) return true;
  if (englishAllergyMarker(summary)) return true;
  return false;
}

function isSummarySafetyFalsePositive(summary: string): boolean {
  const n = norm(summary);
  const en = summary.trim().normalize("NFKC").toLowerCase();
  if (!SAFETY_SUMMARY_FALSE_POSITIVE.test(n) && !/soy\s+latte/iu.test(en)) {
    return false;
  }
  return (
    !hasSevereSafetyMarkers(summary) &&
    !recordHasSevereCooccurrence(n) &&
    !SHORT_FOOD_AVOID.test(n)
  );
}

function textHasSevereMarker(normalized: string): boolean {
  if (EMERGENCY_VISIT_NON_FOOD.test(normalized) && !foodAllergyCtx(normalized)) {
    return false;
  }
  if (FIRST_AID_KIT.test(normalized)) {
    const stripped = normalized.replace(/救急箱/gu, "");
    if (
      !SEVERE_CORE.test(stripped) &&
      !THROAT_SEVERE.test(stripped) &&
      !FOOD_SEVERE_AVOID.test(stripped)
    ) {
      return false;
    }
  }
  if (SEVERE_NEGATION.test(normalized)) return false;
  if (LIFE_THREAT_FOOD.test(normalized)) {
    return lifeThreatWithFoodInSameSentence(normalized);
  }
  return (
    SEVERE_CORE.test(normalized) ||
    THROAT_SEVERE.test(normalized) ||
    FOOD_SEVERE_AVOID.test(normalized)
  );
}

function sentenceHasSevereContext(normalized: string): boolean {
  const parts = normalized.split(/[。、\n]/);
  for (const p of parts) {
    const part = p.trim();
    if (!part) continue;
    if (SEVERE_NEGATION.test(part)) continue;
    if (/重度|重症/.test(part) && !foodAllergyCtx(part)) continue;
    if (FIRST_AID_KIT.test(part) && !textHasSevereMarker(part.replace(/救急箱/gu, ""))) {
      continue;
    }
    if (
      SEVERE_CORE.test(part) ||
      THROAT_SEVERE.test(part) ||
      FOOD_SEVERE_AVOID.test(part)
    ) {
      return true;
    }
  }
  return textHasSevereMarker(normalized);
}

/**
 * 正規化済み全文で食物・アレルゲン文脈と重度マーカーが共起（文をまたいで可）。
 */
export function recordHasSevereCooccurrence(normalizedFull: string): boolean {
  if (!normalizedFull.trim()) return false;
  if (SEVERE_NEGATION.test(normalizedFull)) return false;
  const hasFood = foodAllergyCtx(normalizedFull);
  const hasSevere = sentenceHasSevereContext(normalizedFull);
  if (hasFood && hasSevere) return true;
  const parts = normalizedFull.split(/[。、\n]/);
  if (
    hasFood &&
    parts.some(
      (part) =>
        /(重度|重症|severe)/u.test(part) &&
        !NON_ALLERGY_SEVERE_TOPIC.test(part),
    )
  ) {
    return true;
  }
  for (const part of parts) {
    const p = part.trim();
    if (!p) continue;
    if (/(重度|重症|severe)/u.test(p) && foodAllergyCtx(p)) {
      if (!NON_ALLERGY_SEVERE_TOPIC.test(p)) return true;
    }
  }
  return FOOD_SEVERE_AVOID.test(normalizedFull);
}

export function hasSevereSafetyMarkers(summary: string): boolean {
  const n = norm(summary);
  if (recordHasSevereCooccurrence(n)) return true;
  if (sentenceHasSevereContext(n)) return true;
  return FOOD_SEVERE_AVOID.test(n);
}

/** ○○アレルギーはない 等・後続なしの特定否定 */
export function isSpecificAllergenNegationOnly(summary: string): boolean {
  if (summaryHasResidualAllergySignal(summary)) return false;
  const n = norm(summary.trim());
  if (!/あれるぎー/.test(n)) return false;
  if (isPureAllergyNegationWholeString(summary)) return true;
  const patterns = [/^[^、。]+あれるぎー(?:ではない|はない|はありません)\.?$/u];
  if (!patterns.some((re) => re.test(n))) return false;
  return foodAllergyCtx(n) || /甲殻|食物|たまご|卵|そば|くるみ/u.test(n);
}

/** 全文が否定のみ（例: アレルギーなし / ○○アレルギーはない） */
export function isExactAllergyNegationOnly(summary: string): boolean {
  if (summaryHasResidualAllergySignal(summary)) return false;
  if (isSpecificAllergenNegationOnly(summary)) return true;
  return isPureAllergyNegationWholeString(summary);
}

const OPERATIONAL_AVOID_ONLY =
  /^(?:喫煙|禁煙|朝食|写真|連絡|ペット|電話).{0,8}(?:ng|不可|だめ|禁止)/u;

const DIETARY_CONFIRM_TOPIC =
  /豚肉|ぶたにく|ハラール|はらーる|halal|アルコール|あるこーる|お酒|ビール|びーる|牡蠣|ほたて|帆立|ベジタリアン|清真/u;

export function dietaryRestrictionConfirmLabel(summary: string): string | null {
  if (!FREE_TEXT_OFFICIAL_SAFETY) return null;
  const raw = summary.trim();
  const n = norm(raw);
  if (OPERATIONAL_AVOID_ONLY.test(n)) return null;
  if (!DIETARY_CONFIRM_TOPIC.test(n) && !/(?:牡蠣|帆立).{0,6}(?:ng|不可)/u.test(n)) {
    return null;
  }
  if (!/ng|不可|だめ|控え|希望|抜き|×/iu.test(n)) return null;
  if (isExactAllergyNegationOnly(raw)) return null;
  return `要確認: ${raw.slice(0, 72)}`;
}

function lifeThreatWithFoodInSameSentence(sentence: string): boolean {
  if (!LIFE_THREAT_FOOD.test(sentence)) return false;
  const parts = sentence.split(/[、。]/);
  for (const part of parts) {
    const p = part.trim();
    if (!p) continue;
    if (LIFE_THREAT_FOOD.test(p) && foodAllergyCtx(p)) return true;
  }
  return LIFE_THREAT_FOOD.test(sentence) && foodAllergyCtx(sentence);
}

export function healthAllergySuspectLine(
  m: Pick<Moment, "categoryId" | "summary" | "visibility" | "unlinkReview" | "subjectWho">,
): string | null {
  if (!FREE_TEXT_OFFICIAL_SAFETY) return null;
  if (m.categoryId !== "health_allergy") return null;
  if (m.visibility !== "normal" || m.unlinkReview === 1) return null;
  const full = { ...m, unlinkReview: 0 } as Moment;
  if (isSafetyMoment(full)) return null;
  if (isExactAllergyNegationOnly(m.summary) || isSpecificAllergenNegationOnly(m.summary)) {
    return null;
  }
  const n = norm(m.summary);
  if (CLAUSE_EXCEPTION.test(n) && foodAllergyCtx(n) && /苦手|控えたい|飲めない|かゆ|ng|不可/u.test(n)) {
    const prefix = safetySubjectPrefix({ subjectWho: m.subjectWho });
    return `要確認: アレルギーの可能性 — ${prefix}${m.summary.trim()}`;
  }
  return null;
}

/** 否定句を除いた残りの文（表示・照合とも原文の字形を維持） */
export function effectiveSummaryAfterAllergyNegation(summary: string): string {
  const s = summary.trim();
  if (isExactAllergyNegationOnly(s)) return "";
  const tailPatterns = [
    /^.+?アレルギー(?:ではない|ではありません|ではなく|はない|じゃない)(?:が|けど|けれど|、|。|\.|\s+)(.+)$/u,
    /^.+?はアレルギー(?:ではない|ではありません)(?:が|けど|、|。|\.|\s+)(.+)$/u,
  ];
  for (const re of tailPatterns) {
    const m = s.match(re);
    if (m?.[1]?.trim() && m[1].trim().length >= 2) return m[1].trim();
  }
  const stripped = s.replace(
    /[（(][^）)]*アレルギー[^）)]*(ではない|ではありません)[^）)]*[）)]/gu,
    "",
  ).trim();
  if (stripped.length >= 2 && stripped !== s) return stripped;
  if (/アレルギー(ではない|ではありません|ではなく|はない)\.?$/u.test(s)) return "";
  return s;
}

export function isPreferenceOnlySummary(summary: string): boolean {
  if (hasShortFoodAllergyAvoidMarker(summary)) return false;
  if (/（本人の好み）|（苦手）|（好み）/u.test(summary)) return true;
  const n = norm(summary);
  if (
    foodAllergyCtx(n) &&
    /苦手|控えたい|食べられない|飲めない/u.test(n) &&
    !/（本人の好み）|\(本人の好み\)/u.test(summary)
  ) {
    return false;
  }
  if (/\(本人の好み\)|\(苦手\)|\(好み\)/u.test(n)) return true;
  if (!PREFERENCE.test(n)) return false;
  if (MILD_SYMPTOM.test(n) || ALLERGY_EXPLICIT.test(n)) return false;
  if (recordHasSevereCooccurrence(n) || hasSevereSafetyMarkers(summary)) return false;
  if (/\(本人の好み\)|\(苦手\)|\(好み\)/u.test(n)) return true;
  if (/（本人の好み）|（苦手）|（好み）/u.test(summary)) return true;
  return PREFERENCE.test(n) && !AVOID_STRONG.test(n);
}

function foodSymptomHit(body: string): boolean {
  const n = norm(body);
  if (!MILD_SYMPTOM.test(n) && !ALLERGY_EXPLICIT.test(n)) return false;
  if (FOOD_TOKEN.test(n)) return true;
  if (
    /ちーず|チーズ|牛乳|ぎゅうにゅう|卵|たまご|そば|さば|サバ|小麦|こむぎ|なっつ|ぴーなっつ|かに|えび|甲殻/u.test(
      n,
    )
  ) {
    return true;
  }
  return false;
}

function isSuspectMomentBody(
  m: Pick<Moment, "categoryId" | "summary" | "visibility">,
): boolean {
  if (!FREE_TEXT_OFFICIAL_SAFETY) return false;
  if (m.categoryId === "health_allergy") return false;
  if (m.visibility !== "normal") return false;
  const s = m.summary.trim();
  if (isExactAllergyNegationOnly(s)) return false;
  if (isPreferenceOnlySummary(s)) return false;
  if (wouldBeSafetyMomentCore(m)) return false;
  const eff = effectiveSummaryAfterAllergyNegation(s);
  const body = eff.length >= 2 ? eff : s;
  const nb = norm(body);
  if (isExactAllergyNegationOnly(s) && body === s) return false;
  if (RAW_AVOID_WITHOUT_SYMPTOM.test(nb)) return false;
  let hit = false;
  if (ALLERGY_EXPLICIT.test(nb)) hit = true;
  if (foodSymptomHit(body)) hit = true;
  if (m.categoryId === "avoid_dislikes") {
    if (AVOID_STRONG.test(nb) && !isPreferenceOnlySummary(body)) {
      if (!MILD_SYMPTOM.test(nb) && !ALLERGY_EXPLICIT.test(nb)) {
        hit = false;
      } else {
        hit = true;
      }
    }
    if (/出さない|提供しない/.test(nb) && foodAllergyCtx(nb)) hit = true;
    const soft = /苦手|控えたい|食べられない|飲めない/u;
    if (foodAllergyCtx(nb) && soft.test(nb)) hit = true;
  }
  if (hasShortFoodAllergyAvoidMarker(body)) hit = true;
  return hit;
}

/** unlinkReview を無視した公式安全判定 */
function wouldBeSafetyMomentCore(
  m: Pick<Moment, "categoryId" | "summary" | "visibility"> & {
    subjectWho?: Moment["subjectWho"];
  },
): boolean {
  if (!FREE_TEXT_OFFICIAL_SAFETY) return false;
  if (m.visibility !== "normal") return false;
  const s = m.summary.trim();
  if (isSummarySafetyFalsePositive(s)) return false;
  if (
    EMERGENCY_VISIT_NON_FOOD.test(s) &&
    !foodAllergyCtx(norm(s))
  ) {
    return false;
  }
  if (isPreferenceOnlySummary(s)) return false;
  const n = norm(s);
  if (hasSevereSafetyMarkers(s) || recordHasSevereCooccurrence(n)) return true;
  if (isExactAllergyNegationOnly(s)) return false;
  if (isSpecificAllergenNegationOnly(s)) return false;
  if (m.categoryId === "health_allergy") {
    if (SEVERE_NEGATION.test(n)) return false;
    if (hasParenExceptAllergen(s)) return true;
    if (
      CLAUSE_EXCEPTION.test(n) &&
      foodAllergyCtx(n) &&
      /苦手|控えたい|飲めない|かゆ|ng|不可/u.test(n)
    ) {
      return false;
    }
    if (/あれるぎー(ではない|ではありません|はない|じゃない|なし|ない)/u.test(n)) {
      return hasSevereSafetyMarkers(s) || recordHasSevereCooccurrence(n);
    }
    if (dietaryRestrictionConfirmLabel(s)) return false;
    if (LIFE_THREAT_FOOD.test(n) && !lifeThreatWithFoodInSameSentence(n)) {
      return false;
    }
    if (!hasAllergenContent(s) && !hasSevereSafetyMarkers(s)) return false;
    return true;
  }
  return false;
}

export function wouldBeSafetyMoment(m: Moment): boolean {
  return wouldBeSafetyMomentCore(m);
}

export function isSafetyMoment(m: Moment): boolean {
  if (m.unlinkReview === 1) return false;
  return wouldBeSafetyMomentCore(m);
}

export function isNegatedSafety(summary: string): boolean {
  return isExactAllergyNegationOnly(summary);
}

export function allergySuspectLine(m: Moment): string | null {
  if (!FREE_TEXT_OFFICIAL_SAFETY) return null;
  if (m.categoryId === "health_allergy") return null;
  if (m.visibility !== "normal") return null;
  if (m.unlinkReview === 1) return null;
  if (isSafetyMoment(m)) return null;
  const s = m.summary.trim();
  if (!isSuspectMomentBody(m)) return null;
  const prefix = safetySubjectPrefix({ subjectWho: m.subjectWho });
  const body = effectiveSummaryAfterAllergyNegation(s);
  return `要確認: アレルギーの可能性 — ${prefix}${body || s}`;
}

export function safetyLineForFreeMemo(body: string): string | null {
  if (!FREE_TEXT_OFFICIAL_SAFETY) return null;
  const t = body.trim();
  if (isExactAllergyNegationOnly(t) || isSpecificAllergenNegationOnly(t)) return null;
  if (dietaryRestrictionConfirmLabel(t)) return null;
  if (hasShortFoodAllergyAvoidMarker(t)) {
    return `【安全】${t}`;
  }
  const pseudo = {
    categoryId: "other_notable",
    summary: body,
    visibility: "normal",
    unlinkReview: 0,
    subjectWho: null,
  } as Moment;
  if (isSafetyMoment(pseudo)) {
    const prefix = safetySubjectPrefix({ subjectWho: null });
    return `【安全】${prefix}${body}`;
  }
  return allergySuspectLine(pseudo);
}

export type UnlinkReviewDisplay = {
  tier: "severe_safety" | "suspect" | "neutral";
  prepLabel: string;
  safetyBoxLine: string | null;
  kitchenSuffix: boolean;
};

export function unlinkReviewDisplay(m: Moment): UnlinkReviewDisplay | null {
  if (m.unlinkReview !== 1 || m.visibility === "hidden") return null;
  const original = m.summary.trim();
  const prefix = safetySubjectPrefix({ subjectWho: m.subjectWho });
  const pseudo = { ...m, unlinkReview: 0 };

  if (wouldBeSafetyMoment(pseudo)) {
    const safetyBoxLine = `要確認（紐付け解除後）【安全】${prefix}${original}`;
    return {
      tier: "severe_safety",
      prepLabel: safetyBoxLine,
      safetyBoxLine,
      kitchenSuffix: true,
    };
  }

  if (isSuspectMomentBody(pseudo)) {
    const safetyBoxLine = `要確認（紐付け解除後）: ${prefix}${original}`;
    return {
      tier: "suspect",
      prepLabel: safetyBoxLine,
      safetyBoxLine,
      kitchenSuffix: true,
    };
  }

  if (hasShortFoodAllergyAvoidMarker(original)) {
    const safetyBoxLine = `要確認（紐付け解除後）: ${prefix}${original}`;
    return {
      tier: "suspect",
      prepLabel: safetyBoxLine,
      safetyBoxLine,
      kitchenSuffix: true,
    };
  }

  const prepLabel = `記録（紐付け解除後・要確認）: ${original}`;
  return {
    tier: "neutral",
    prepLabel,
    safetyBoxLine: null,
    kitchenSuffix: false,
  };
}

export function unlinkReviewLineForMoment(m: Moment): string | null {
  const d = unlinkReviewDisplay(m);
  if (!d) return null;
  if (d.tier === "neutral") return d.prepLabel;
  return d.safetyBoxLine ?? d.prepLabel;
}

export function unlinkReviewDisplayForTimelineBody(
  body: string,
): UnlinkReviewDisplay {
  const pseudo = {
    categoryId: "other_notable",
    summary: body,
    visibility: "normal",
    unlinkReview: 1,
    subjectWho: null,
  } as Moment;
  return (
    unlinkReviewDisplay(pseudo) ?? {
      tier: "neutral",
      prepLabel: `記録（紐付け解除後・要確認）: ${body.trim()}`,
      safetyBoxLine: null,
      kitchenSuffix: false,
    }
  );
}

export function unlinkReviewLineForTimeline(body: string): string | null {
  const d = unlinkReviewDisplayForTimelineBody(body);
  return d.safetyBoxLine ?? (d.tier === "neutral" ? null : d.prepLabel);
}

/** @deprecated use unlinkReviewLineForMoment */
export function unlinkReviewSafetyLine(m: Moment): string | null {
  return unlinkReviewLineForMoment(m);
}

export function normalizeSubjectWho(raw: string | null | undefined): string | null {
  if (!raw?.trim()) return null;
  let w = raw.trim();
  if (w.startsWith("（") && w.endsWith("）")) {
    w = w.slice(1, -1);
  }
  w = w.replace(/（([^）]+)）/gu, "・$1");
  return w.trim() || null;
}

export function safetySubjectPrefix(
  m: Pick<Moment, "subjectWho"> | { subjectWho?: string | null },
): string {
  const who = normalizeSubjectWho(m.subjectWho);
  if (!who || who === "代表者" || who === "不明") return "";
  return `（${who}）`;
}

export function isFoodPreferenceOnly(summary: string): boolean {
  return isPreferenceOnlySummary(summary);
}

/** avoid/dislikes のアレルギー相当 — prep では要確認 tier（【安全】の直後） */
export function avoidDislikeConfirmPrepLabel(
  m: Pick<Moment, "categoryId" | "summary" | "visibility" | "unlinkReview" | "subjectWho">,
): string | null {
  if (!FREE_TEXT_OFFICIAL_SAFETY) return null;
  if (m.categoryId !== "avoid_dislikes") return null;
  if (m.visibility !== "normal") return null;
  if (m.unlinkReview === 1) return null;
  if (/（本人の好み）|（好み）|\(本人の好み\)/u.test(m.summary)) return null;
  if (isExactAllergyNegationOnly(m.summary) || isSpecificAllergenNegationOnly(m.summary)) {
    return null;
  }
  const dietary = dietaryRestrictionConfirmLabel(m.summary);
  if (dietary) return dietary;
  const full = { ...m, unlinkReview: 0 } as Moment;
  if (isSafetyMoment(full)) return null;
  const n = norm(m.summary);
  const soft = /苦手|控えたい|食べられない|飲めない/u;
  if (foodAllergyCtx(n) && soft.test(n)) {
    const food = extractAvoidFoodLabel(m.summary);
    return `要確認: 「${food}」は苦手・要確認`;
  }
  if (!foodAllergyCtx(n) && !hasShortFoodAllergyAvoidMarker(m.summary)) {
    return null;
  }
  if (!/出さない|提供しない|避ける|ng|不可|だめ|×/iu.test(n)) {
    if (!hasShortFoodAllergyAvoidMarker(m.summary)) return null;
  }
  const food = extractAvoidFoodLabel(m.summary);
  return `要確認: 提供で「${food}」を出さない`;
}

export function extractAvoidFoodLabel(summary: string): string {
  const s = summary.trim();
  const m = s.match(
    /(?:エビ|えび|蟹|カニ|かに|甲殻類|そば|さば|落花生|ピーナッツ|卵|くるみ|ナッツ|ごま|大豆|小麦|乳製品|牛乳|果物|チーズ)/u,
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

export function momentHasFormalSafetyRow(m: Moment): boolean {
  return isSafetyMoment(m);
}

export function discardRequiresAdmin(
  input: Pick<Moment, "categoryId" | "summary" | "visibility" | "subjectWho">,
): boolean {
  if (input.categoryId === "health_allergy" && !isExactAllergyNegationOnly(input.summary)) {
    return true;
  }
  const pseudo = {
    ...input,
    categoryId: input.categoryId,
    summary: input.summary,
    visibility: "normal",
    unlinkReview: 0,
    subjectWho: input.subjectWho ?? null,
  } as Moment;
  if (wouldBeSafetyMoment(pseudo)) return true;
  if (allergySuspectLine(pseudo)) return true;
  if (safetyLineForFreeMemo(input.summary.trim())) return true;
  if (freeTextNeedsAllergyMigration(input.summary)) return true;
  return false;
}

export function saveHintForText(summary: string): string | null {
  return allergyRegistrationHint(summary)?.message ?? null;
}

export function saveHintAllergyCategory(
  m: Pick<Moment, "categoryId" | "summary">,
): string | null {
  return saveHintAllergyCategoryDetail(m)?.message ?? null;
}

export function saveHintAllergyCategoryDetail(
  m: Pick<Moment, "categoryId" | "summary">,
) {
  if (isExactAllergyNegationOnly(m.summary)) return null;
  if (m.categoryId === "health_allergy") return null;
  return allergyRegistrationHint(m.summary);
}