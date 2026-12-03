export type AvoidItemCode =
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

export type AvoidItemDef = {
  code: AvoidItemCode;
  labelJa: string;
  common: boolean;
  expandsTo?: AvoidItemCode[];
};

const DEFS: AvoidItemDef[] = [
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

export function listAvoidItemDefs(): AvoidItemDef[] {
  return DEFS;
}

export function commonAvoidItemDefs(): AvoidItemDef[] {
  return DEFS.filter((d) => d.common && d.code !== "other");
}

export function moreAvoidItemDefs(): AvoidItemDef[] {
  return DEFS.filter((d) => !d.common && d.code !== "other");
}

export function avoidItemLabel(
  code: AvoidItemCode | string,
  otherText?: string | null,
): string {
  if (code === "other" && otherText?.trim()) return otherText.trim().slice(0, 40);
  return BY_CODE.get(code as AvoidItemCode)?.labelJa ?? String(code);
}

export function isValidAvoidItemCode(code: string): code is AvoidItemCode {
  return BY_CODE.has(code as AvoidItemCode);
}