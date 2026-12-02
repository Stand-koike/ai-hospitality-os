import type { guestMoments } from "@/db/schema";

type Moment = typeof guestMoments.$inferSelect;

const PREFERENCE =
  /好き|大好き|好む|本人の好み|が好み|好みで|の好み|よく頼む|よく注文|希望/;

const ALLERGY_EXPLICIT =
  /アレルギー|アナフィラキシー|エピペン|じんましん|蕁麻疹|喘息|息苦しい|口がかゆ|かゆくなる|唇が腫れ|唇が腹れ/;

const AVOID_STRONG =
  /一切だめ|一切ダメ|食べられない|食べられません/;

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
  if (m.categoryId !== "health_allergy") return false;
  return !isExactAllergyNegationOnly(m.summary);
}

export function isNegatedSafety(summary: string): boolean {
  return isExactAllergyNegationOnly(summary);
}

/** health_allergy 以外で、アレルギー疑いの一文（【安全】ではなく要確認行） */
export function allergySuspectLine(m: Moment): string | null {
  if (m.categoryId === "health_allergy") return null;
  if (m.visibility !== "normal") return null;
  const s = m.summary.trim();
  if (PREFERENCE.test(s) && !ALLERGY_EXPLICIT.test(s)) return null;
  if (isExactAllergyNegationOnly(s)) return null;
  if (/アレルギーではないが|アレルギーではないけど|アレルギーではなく/u.test(s)) {
    return null;
  }
  let hit = false;
  if (ALLERGY_EXPLICIT.test(s)) hit = true;
  if (
    m.categoryId === "avoid_dislikes" &&
    (AVOID_STRONG.test(s) || ALLERGY_EXPLICIT.test(s))
  ) {
    hit = true;
  }
  if (!hit) return null;
  const prefix = safetySubjectPrefix({ subjectWho: m.subjectWho });
  return `要確認: アレルギーの可能性${prefix}${s}`;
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