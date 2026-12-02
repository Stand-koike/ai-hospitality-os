import type { guestMoments } from "@/db/schema";

type Moment = typeof guestMoments.$inferSelect;

const PREFERENCE =
  /好き|大好き|好む|本人の好み|が好み|好みで|の好み|よく頼む|よく注文|希望/;

const SEVERE_MARKERS =
  /エピペン|アナフィラキシー|救急搬送|重度|喉(が)?イガイガ|喉の腫れ|じんましん|蕁麻疹|喘息発作|息苦しい|唇が腫れ/;

const FOOD_SEVERE_AVOID =
  /(卵|牛乳|小麦|そば|ナッツ|くるみ|ピーナッツ|乳製品|エビ|えび|カニ|かに|甲殻類).{0,18}(一切だめ|一切ダメ|一切食べられない|食べられない|食べられません)/;

const ALLERGY_EXPLICIT =
  /アレルギー|アナフィラキシー|エピペン|じんましん|蕁麻疹|喘息|息苦しい|口がかゆ|かゆくなる|唇が腫れ|唇が腹れ/;

const AVOID_STRONG =
  /一切だめ|一切ダメ|食べられない|食べられません/;

const MILD_SYMPTOM =
  /おなかを壊す|気持ち悪くなる|腹痛|下痢|吐き気|蕁麻疹|じんましん|発疹|息苦しい/;

const FOOD_MARKER =
  /牛乳|ピーナッツ|卵|小麦|そば|ナッツ|くるみ|カニ|エビ|えび|蟹|甲殻類|乳製品|甲殻類|果物|ごま|大豆/;

export function hasSevereSafetyMarkers(summary: string): boolean {
  const s = summary.trim();
  if (SEVERE_MARKERS.test(s)) return true;
  if (FOOD_SEVERE_AVOID.test(s)) return true;
  return false;
}

/** 否定句を除いた残りの文（重複行を出さない） */
export function effectiveSummaryAfterAllergyNegation(summary: string): string {
  const s = summary.trim();
  const patterns = [
    /^(.+?)アレルギー(ではない|ではありません|ではなく|はない|じゃない)(?:が|けど|けれど|、|。|\.|\s|$)(.*)$/u,
    /^(.+?)はアレルギー(ではない|ではありません)(?:が|けど|、|。|\.|\s|$)(.*)$/u,
    /（[^）]*アレルギー[^）]*ではない[^）]*）/gu,
  ];
  let out = s;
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
  if (/アレルギー(ではない|ではありません|ではなく|はない)\.?$/u.test(out)) return "";
  return out.replace(/^[、。\s]+/, "").trim() || s;
}

export function allergyNegationClauseOnly(summary: string): boolean {
  const eff = effectiveSummaryAfterAllergyNegation(summary);
  return eff !== summary.trim() && eff.length >= 2;
}

/** 全文が否定のみ（例: アレルギーなし / ○○アレルギーはない） */
export function isExactAllergyNegationOnly(summary: string): boolean {
  const s = summary.trim();
  if (/^アレルギー(なし|ない|無し)\.?$/u.test(s)) return true;
  const m = s.match(/^(.+?)アレルギー(はない|ではない|ではありません|ない|無し)\.?$/u);
  if (!m) return false;
  const head = m[1].replace(/[（()）\s、。・]/gu, "").trim();
  if (head.length > 12) return false;
  if (/重度|症状|エピ|じんま|蕁麻|喘息|息苦|食べられ|一切|大丈夫|以前|最近|今は|カニ|エビ|そば|卵|ナッツ/u.test(s)) {
    return false;
  }
  return true;
}

export function isSafetyMoment(m: Moment): boolean {
  if (m.visibility !== "normal") return false;
  if (m.unlinkReview === 1) return false;
  const s = m.summary.trim();
  if (hasSevereSafetyMarkers(s)) return true;
  const eff = effectiveSummaryAfterAllergyNegation(s);
  if (isExactAllergyNegationOnly(eff) || isExactAllergyNegationOnly(s)) return false;
  if (m.categoryId === "health_allergy") return true;
  return false;
}

export function isNegatedSafety(summary: string): boolean {
  return isExactAllergyNegationOnly(summary);
}

/** health_allergy 以外で、アレルギー疑いの一文（【安全】ではなく要確認行） */
export function allergySuspectLine(m: Moment): string | null {
  if (m.categoryId === "health_allergy") return null;
  if (m.visibility !== "normal") return null;
  if (m.unlinkReview === 1) return null;
  if (isSafetyMoment(m)) return null;
  const s = m.summary.trim();
  const eff = effectiveSummaryAfterAllergyNegation(s);
  const body = eff.length >= 2 ? eff : s;
  if (isExactAllergyNegationOnly(s) && body === s) return null;
  if (PREFERENCE.test(body) && !ALLERGY_EXPLICIT.test(body) && !MILD_SYMPTOM.test(body)) {
    return null;
  }
  let hit = false;
  if (ALLERGY_EXPLICIT.test(body)) hit = true;
  if (FOOD_MARKER.test(body) && MILD_SYMPTOM.test(body)) hit = true;
  if (m.categoryId === "avoid_dislikes") {
    if (AVOID_STRONG.test(body) || /出さない|提供しない/.test(body)) hit = true;
    if (FOOD_MARKER.test(body) && MILD_SYMPTOM.test(body)) hit = true;
  }
  if (/食べられない|食べられません/.test(body) && FOOD_MARKER.test(body)) hit = true;
  if (!hit) return null;
  const prefix = safetySubjectPrefix({ subjectWho: m.subjectWho });
  return `要確認: アレルギーの可能性 — ${prefix}${body}`;
}

export function unlinkReviewSafetyLine(m: Moment): string | null {
  if (m.unlinkReview !== 1) return null;
  if (m.categoryId !== "health_allergy") return null;
  if (isExactAllergyNegationOnly(m.summary)) return null;
  const prefix = safetySubjectPrefix({ subjectWho: m.subjectWho });
  return `要確認（紐付け解除後）${prefix}${m.summary}`;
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
  return PREFERENCE.test(summary.trim()) && !ALLERGY_EXPLICIT.test(summary);
}

/** 提供回避ラベル用 — 食材名を文から抽出（単語キーワード推論はしない） */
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

/** 同一 moment を【安全】prep と avoid の両方に載せない */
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
  if (allergySuspectLine(pseudo)) {
    return "アレルギー・体調の可能性があります。カテゴリ「健康・アレルギー」での記録をご検討ください。";
  }
  return null;
}