export type AllergenCode =
  | "ebi"
  | "kani"
  | "kurumi"
  | "komugi"
  | "soba"
  | "tamago"
  | "nyuu"
  | "rakkasei"
  | "koukaku"
  | "kai"
  | "awabi"
  | "ika"
  | "ikura"
  | "orange"
  | "cashew"
  | "kiwi"
  | "beef"
  | "goma"
  | "sake"
  | "saba"
  | "daizu"
  | "chicken"
  | "banana"
  | "pork"
  | "matsutake"
  | "momo"
  | "yamaimo"
  | "ringo"
  | "gelatin"
  | "almond"
  | "kaki"
  | "hotate"
  | "other";

export type AllergenDef = {
  code: AllergenCode;
  labelJa: string;
  common: boolean;
  /** 甲殻類ショートカットなど、prep では複数行に展開 */
  expandsTo?: AllergenCode[];
};

const DEFS: AllergenDef[] = [
  { code: "ebi", labelJa: "えび", common: true },
  { code: "kani", labelJa: "かに", common: true },
  { code: "kurumi", labelJa: "くるみ", common: true },
  { code: "komugi", labelJa: "小麦", common: true },
  { code: "soba", labelJa: "そば", common: true },
  { code: "tamago", labelJa: "卵", common: true },
  { code: "nyuu", labelJa: "乳", common: true },
  { code: "rakkasei", labelJa: "落花生", common: true },
  { code: "koukaku", labelJa: "甲殻類（えび・かに）", common: true, expandsTo: ["ebi", "kani"] },
  { code: "kai", labelJa: "貝類", common: true },
  { code: "kaki", labelJa: "牡蠣", common: true },
  { code: "hotate", labelJa: "帆立", common: true },
  { code: "ika", labelJa: "いか", common: true },
  { code: "awabi", labelJa: "あわび", common: false },
  { code: "ikura", labelJa: "いくら", common: false },
  { code: "orange", labelJa: "オレンジ", common: false },
  { code: "cashew", labelJa: "カシューナッツ", common: false },
  { code: "kiwi", labelJa: "キウイ", common: false },
  { code: "beef", labelJa: "牛肉", common: false },
  { code: "goma", labelJa: "ごま", common: false },
  { code: "sake", labelJa: "さけ", common: false },
  { code: "saba", labelJa: "さば", common: false },
  { code: "daizu", labelJa: "大豆", common: false },
  { code: "chicken", labelJa: "鶏肉", common: false },
  { code: "banana", labelJa: "バナナ", common: false },
  { code: "pork", labelJa: "豚肉", common: false },
  { code: "matsutake", labelJa: "まつたけ", common: false },
  { code: "momo", labelJa: "もも", common: false },
  { code: "yamaimo", labelJa: "やまいも", common: false },
  { code: "ringo", labelJa: "りんご", common: false },
  { code: "gelatin", labelJa: "ゼラチン", common: false },
  { code: "almond", labelJa: "アーモンド", common: false },
  { code: "other", labelJa: "その他", common: false },
];

const BY_CODE = new Map(DEFS.map((d) => [d.code, d]));

export function listAllergenDefs(): AllergenDef[] {
  return DEFS;
}

export function commonAllergenDefs(): AllergenDef[] {
  return DEFS.filter((d) => d.common && d.code !== "other");
}

export function moreAllergenDefs(): AllergenDef[] {
  return DEFS.filter((d) => !d.common && d.code !== "other");
}

export function allergenLabel(code: AllergenCode | string, otherText?: string | null): string {
  if (code === "other" && otherText?.trim()) return otherText.trim().slice(0, 40);
  return BY_CODE.get(code as AllergenCode)?.labelJa ?? code;
}

export function expandAllergenCodes(
  code: AllergenCode | string,
): Array<{ code: AllergenCode; label: string }> {
  const def = BY_CODE.get(code as AllergenCode);
  if (!def) return [];
  if (def.expandsTo?.length) {
    return def.expandsTo.map((c) => ({
      code: c,
      label: allergenLabel(c),
    }));
  }
  return [{ code: def.code, label: def.labelJa }];
}

export const SEVERITY_LABELS: Record<string, string> = {
  life: "命に関わる",
  symptoms: "症状が出る",
  unknown: "不明・未確認",
};

/** 自由文からアレルゲン推測（ヒント用・誤検知可） */
const GUESS_PATTERNS: { re: RegExp; code: AllergenCode }[] = [
  { re: /えび|海老|エビ|shrimp/i, code: "ebi" },
  { re: /かに|蟹|カニ|crab/i, code: "kani" },
  { re: /甲殻類|shellfish/i, code: "koukaku" },
  { re: /そば|蕎麦|さば|サバ|buckwheat/i, code: "soba" },
  { re: /卵|たまご|egg/i, code: "tamago" },
  { re: /乳|牛乳|ヨーグルト|yogurt|milk/i, code: "nyuu" },
  { re: /小麦|こむぎ|wheat/i, code: "komugi" },
  { re: /落花生|ピーナッツ|peanut/i, code: "rakkasei" },
  { re: /くるみ|胡桃/i, code: "kurumi" },
  { re: /牡蠣|かき(?!\w)/i, code: "kaki" },
  { re: /帆立|ほたて/i, code: "hotate" },
  { re: /貝|かい/i, code: "kai" },
  { re: /いか|イカ|烏賊/i, code: "ika" },
  { re: /豚肉/i, code: "pork" },
];

export function guessAllergenFromFreeText(text: string): AllergenCode | null {
  const t = text.trim();
  if (!t) return null;
  for (const { re, code } of GUESS_PATTERNS) {
    if (re.test(t)) return code;
  }
  if (/あれるぎー|アナフィラキシー|anaphylax/i.test(t)) return null;
  return null;
}

const SYMPTOM_WORDS =
  /かゆみ?|痒み?|腹れ|腫れ|唇が|下痢|気持ち悪|吐き気|息苦し|じんましん|蕁麻疹|蕁麻/u;

export function freeTextMayMentionAllergy(text: string): boolean {
  const t = text.trim();
  if (!t) return false;
  if (/アレルギー|アナフィラキシー|anaphylax|allerg/i.test(t)) return true;
  if (guessAllergenFromFreeText(t)) return true;
  if (SYMPTOM_WORDS.test(t) && guessAllergenFromFreeText(t)) return true;
  return false;
}

/** ヒント用（アレルギー語なし + 食品 + 症状語） */
export function freeTextMaySuggestAllergyCheck(text: string): boolean {
  const t = text.trim();
  if (!t) return false;
  if (/（本人の好み）|\(本人の好み\)|アレルギーではない/u.test(t)) return false;
  if (freeTextMayMentionAllergy(t)) return true;
  const food = guessAllergenFromFreeText(t);
  return Boolean(food && SYMPTOM_WORDS.test(t));
}

export function allergenCodesImpliedByText(text: string): Set<AllergenCode> {
  const out = new Set<AllergenCode>();
  const t = text.trim();
  if (/甲殻類|shellfish/i.test(t)) {
    out.add("ebi");
    out.add("kani");
    return out;
  }
  for (const { re, code } of GUESS_PATTERNS) {
    if (re.test(t)) {
      for (const e of expandAllergenCodes(code)) {
        out.add(e.code);
      }
    }
  }
  return out;
}

export function guessSeverityFromLegacyText(
  text: string,
): "life" | "symptoms" | "unknown" {
  const t = text.trim();
  if (/命に|アナフィラキシー|anaphylax|重度|接触注意|救急/u.test(t)) return "life";
  if (/症状|かゆ|下痢|気持ち悪|じんましん|蕁麻|腫れ|腹れ/u.test(t)) return "symptoms";
  return "unknown";
}

export function allergenPrefillCodesFromText(text: string): AllergenCode[] {
  const implied = allergenCodesImpliedByText(text);
  if (implied.size > 0) return [...implied];
  const one = guessAllergenFromFreeText(text);
  return one ? [one] : [];
}