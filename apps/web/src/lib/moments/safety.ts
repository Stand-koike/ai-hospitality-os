import type { guestMoments } from "@/db/schema";
import { normalizeSafetyText } from "./safety-text";

type Moment = typeof guestMoments.$inferSelect;

const PREFERENCE =
  /好き|大好き|好む|本人の好み|が好み|好みで|の好み|よく頼む|よく注文|希望|苦手/;

/** 照合は {@link norm} 後の文面を前提（カタカナ→ひらがな・NFKC） */
const SEVERE_CORE =
  /えぴぺん|epipen|あなふぃらきしー|anaphylaxis|救急車?|救急|救急搬送|命に関わる|しょっく症状|呼吸が苦しい|息が(苦|でき|つま)|じんましん|蕁麻疹|喘息発作|息苦しい|唇が腫れ/u;

const THROAT_SEVERE = /(喉|のど).{0,6}(いがいが|イガイガ|腫れ)/u;

const FOOD_SEVERE_AVOID =
  /(卵|たまご|牛乳|ぎゅうにゅう|小麦|こむぎ|そば|なっつ|くるみ|ぴーなっつ|乳製品|えび|かに|甲殻類|ちーず).{0,22}(一切だめ|一切食べられない|食べられない|食べられません)/u;

const ALLERGY_EXPLICIT =
  /あれるぎー|えぴぺん|あなふぃらきしー|じんましん|蕁麻疹|喘息|息苦しい|口がかゆ|かゆくなる|唇が腫れ/u;

const AVOID_STRONG =
  /一切だめ|食べられない|食べられません/u;

const MILD_SYMPTOM =
  /おなかを壊す|気持ち悪くなる|気持ち悪い|腹痛|下痢|吐き気|蕁麻疹|じんましん|発疹|息苦しい|かゆい|かゆくなる/u;

const FOOD_TOKEN = /[\p{Script=Han}々]{1,12}(?=(で|を|は|が))/u;

const SEVERE_NEGATION =
  /(えぴぺん|epipen).{0,12}(不要|いらない|持っていない|必携でない)|重度(の|な)?あれるぎー(はない|ではない|ではありません)/u;

const FOOD_ALLERGY_CTX =
  /あれるぎー|えぴ|あなふぃ|甲殻|そば|卵|牛乳|小麦|なっつ|ぴーなっつ|かに|えび|くるみ|乳製品|ちーず/u;

function norm(summary: string): string {
  return normalizeSafetyText(summary);
}

function sentenceHasSevereContext(normalized: string): boolean {
  const parts = normalized.split(/[。、\n]/);
  for (const p of parts) {
    const part = p.trim();
    if (!part) continue;
    if (SEVERE_NEGATION.test(part)) continue;
    if (/重度|重症/.test(part) && !FOOD_ALLERGY_CTX.test(part)) continue;
    if (
      SEVERE_CORE.test(part) ||
      THROAT_SEVERE.test(part) ||
      FOOD_SEVERE_AVOID.test(part)
    ) {
      return true;
    }
  }
  return (
    (SEVERE_CORE.test(normalized) || THROAT_SEVERE.test(normalized)) &&
    !SEVERE_NEGATION.test(normalized)
  );
}

export function hasSevereSafetyMarkers(summary: string): boolean {
  const n = norm(summary);
  if (sentenceHasSevereContext(n)) return true;
  return FOOD_SEVERE_AVOID.test(n);
}

/** 全文が否定のみ（例: アレルギーなし / ○○アレルギーはない） */
export function isExactAllergyNegationOnly(summary: string): boolean {
  const n = norm(summary);
  if (/^あれるぎー(なし|ない|無し)\.?$/u.test(n)) return true;
  const m = n.match(/^(.+?)あれるぎー(はない|ではない|ではありません|ない|無し)\.?$/u);
  if (!m) return false;
  const head = m[1].replace(/[（()）\s、。・]/gu, "").trim();
  if (head.length > 12) return false;
  if (/重度|重症|症状|えぴ|じんま|蕁麻|喘息|息苦|食べられ|一切|大丈夫|以前|最近|今は|かに|えび|そば|卵|なっつ/u.test(n)) {
    return false;
  }
  return true;
}

/** 否定句を除いた残りの文（重複行を出さない） */
export function effectiveSummaryAfterAllergyNegation(summary: string): string {
  const s = summary.trim();
  const n = norm(s);
  const patterns = [
    /^(.+?)あれるぎー(ではない|ではありません|ではなく|はない|じゃない)(?:が|けど|けれど|、|。|\.|\s|$)(.*)$/u,
    /^(.+?)はあれるぎー(ではない|ではありません)(?:が|けど|、|。|\.|\s|$)(.*)$/u,
    /[（(][^）)]*あれるぎー[^）)]*ではない[^）)]*[）)]/gu,
  ];
  let out = n;
  for (const re of patterns) {
    if (re.global) {
      out = out.replace(re, "").trim();
      continue;
    }
    const m = out.match(re);
    if (m) {
      const rest = (m[3] ?? m[2] ?? "").trim();
      out = rest.length >= 2 ? rest : out;
    }
  }
  if (/あれるぎー(ではない|ではありません|ではなく|はない)\.?$/u.test(out)) return "";
  if (out === n) return out.replace(/^[、。\s]+/, "").trim() || s;
  return out.replace(/^[、。\s]+/, "").trim() || s;
}

export function isPreferenceOnlySummary(summary: string): boolean {
  const n = norm(summary);
  if (!PREFERENCE.test(n)) return false;
  if (MILD_SYMPTOM.test(n) || ALLERGY_EXPLICIT.test(n)) return false;
  if (/\(本人の好み\)|\(苦手\)|\(好み\)/u.test(n)) return true;
  if (/（本人の好み）|（苦手）|（好み）/u.test(summary)) return true;
  return PREFERENCE.test(n) && !AVOID_STRONG.test(n);
}

function foodSymptomHit(body: string): boolean {
  const n = norm(body);
  if (!MILD_SYMPTOM.test(n) && !ALLERGY_EXPLICIT.test(n)) return false;
  if (FOOD_TOKEN.test(n)) return true;
  if (/ちーず|チーズ|牛乳|ぎゅうにゅう|卵|そば|小麦|なっつ|ぴーなっつ|かに|えび|甲殻/u.test(n)) return true;
  return false;
}

export function isSafetyMoment(m: Moment): boolean {
  if (m.visibility !== "normal") return false;
  if (m.unlinkReview === 1) return false;
  const s = m.summary.trim();
  if (isPreferenceOnlySummary(s)) return false;
  if (hasSevereSafetyMarkers(s)) return true;
  const eff = effectiveSummaryAfterAllergyNegation(s);
  if (isExactAllergyNegationOnly(eff) || isExactAllergyNegationOnly(s)) return false;
  if (m.categoryId === "health_allergy") return true;
  return false;
}

export function isNegatedSafety(summary: string): boolean {
  return isExactAllergyNegationOnly(summary);
}

export function allergySuspectLine(m: Moment): string | null {
  if (m.categoryId === "health_allergy") return null;
  if (m.visibility !== "normal") return null;
  if (m.unlinkReview === 1) return null;
  if (isSafetyMoment(m)) return null;
  const s = m.summary.trim();
  if (isPreferenceOnlySummary(s)) return null;
  const eff = effectiveSummaryAfterAllergyNegation(s);
  const body = eff.length >= 2 ? eff : s;
  if (isExactAllergyNegationOnly(s) && body === s) return null;
  let hit = false;
  if (ALLERGY_EXPLICIT.test(norm(body))) hit = true;
  if (foodSymptomHit(body)) hit = true;
  if (m.categoryId === "avoid_dislikes") {
    const nb = norm(body);
    if (AVOID_STRONG.test(nb) && !isPreferenceOnlySummary(body)) hit = true;
    if (/出さない|提供しない/.test(nb) && FOOD_ALLERGY_CTX.test(nb)) hit = true;
  }
  if (!hit) return null;
  const prefix = safetySubjectPrefix({ subjectWho: m.subjectWho });
  return `要確認: アレルギーの可能性 — ${prefix}${body}`;
}

export function safetyLineForFreeMemo(body: string): string | null {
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

export function unlinkReviewLineForMoment(m: Moment): string | null {
  if (m.unlinkReview !== 1 || m.visibility === "hidden") return null;
  const prefix = safetySubjectPrefix({ subjectWho: m.subjectWho });
  const wouldOfficial = isSafetyMoment({ ...m, unlinkReview: 0 });
  if (wouldOfficial) {
    return `要確認（紐付け解除後）${prefix}${m.summary}`;
  }
  const suspect = allergySuspectLine({ ...m, unlinkReview: 0 });
  if (suspect) {
    return `要確認（紐付け解除後）${m.summary}`;
  }
  return `要確認（紐付け解除後）${prefix}${m.summary}`;
}

export function unlinkReviewLineForTimeline(body: string): string {
  return `要確認（紐付け解除後）${body.slice(0, 120)}`;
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

export function extractAvoidFoodLabel(summary: string): string {
  const s = summary.trim();
  const m = s.match(
    /(?:エビ|えび|蟹|カニ|かに|甲殻類|そば|落花生|ピーナッツ|卵|くるみ|ナッツ|ごま|大豆|小麦|乳製品|牛乳|果物|チーズ)/u,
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

export function saveHintAllergyCategory(
  m: Pick<Moment, "categoryId" | "summary">,
): string | null {
  if (m.categoryId === "health_allergy") return null;
  const pseudo = {
    ...m,
    visibility: "normal",
    unlinkReview: 0,
    subjectWho: null,
  } as Moment;
  if (allergySuspectLine(pseudo) || isSafetyMoment(pseudo)) {
    return "アレルギー・安全の可能性があります。カテゴリ「アレルギー・安全」での記録をご検討ください。";
  }
  return null;
}
