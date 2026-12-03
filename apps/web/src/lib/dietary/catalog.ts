export type DietaryCode =
  | "pork_ng"
  | "halal"
  | "alcohol_free"
  | "vegetarian"
  | "beef_ng"
  | "raw_fish_ng";

export type DietaryDef = {
  code: DietaryCode;
  labelJa: string;
  common: boolean;
};

const DEFS: DietaryDef[] = [
  { code: "pork_ng", labelJa: "豚肉NG", common: true },
  { code: "halal", labelJa: "ハラール希望", common: true },
  { code: "alcohol_free", labelJa: "アルコール不可", common: true },
  { code: "vegetarian", labelJa: "ベジタリアン", common: true },
  { code: "beef_ng", labelJa: "牛肉NG", common: false },
  { code: "raw_fish_ng", labelJa: "生魚不可", common: false },
];

const BY_CODE = new Map(DEFS.map((d) => [d.code, d]));

export function listDietaryDefs(): DietaryDef[] {
  return [...DEFS];
}

export function commonDietaryDefs(): DietaryDef[] {
  return DEFS.filter((d) => d.common);
}

export function moreDietaryDefs(): DietaryDef[] {
  return DEFS.filter((d) => !d.common);
}

export function dietaryLabel(code: DietaryCode | string): string {
  return BY_CODE.get(code as DietaryCode)?.labelJa ?? code;
}

const GUESS: { re: RegExp; code: DietaryCode }[] = [
  {
    re: /豚肉.{0,12}(?:ng|不可|だめ|食べない|食べられない)|(?:ng|不可|食べない).{0,12}豚肉/i,
    code: "pork_ng",
  },
  { re: /ハラール|はらーる|halal|清真/i, code: "halal" },
  {
    re: /アルコール.{0,8}(?:ng|不可)|(?:ng|不可).{0,8}(?:アルコール|お酒|ビール)|禁酒/i,
    code: "alcohol_free",
  },
  { re: /ベジタリアン|菜食|ヴィーガン/i, code: "vegetarian" },
  { re: /牛肉.{0,8}(?:ng|不可)/i, code: "beef_ng" },
];

export function guessDietaryFromFreeText(text: string): DietaryCode | null {
  const t = text.trim();
  if (!t) return null;
  for (const { re, code } of GUESS) {
    if (re.test(t)) return code;
  }
  return null;
}

export function freeTextMaySuggestDietaryRecord(text: string): boolean {
  return guessDietaryFromFreeText(text) !== null;
}

export function buildDietaryPrepLabel(
  code: DietaryCode,
  subjectWho: string | null | undefined,
): string {
  const who = subjectWho?.trim() || "本人";
  return `制限: ${dietaryLabel(code)}（${who}）— 厨房に伝える`;
}