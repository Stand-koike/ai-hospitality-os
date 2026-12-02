/** Normalize personal names / kana for fuzzy comparison (Japan). */

const SMALL_KATAKANA: Record<string, string> = {
  ァ: "ア",
  ィ: "イ",
  ゥ: "ウ",
  ェ: "エ",
  ォ: "オ",
  ャ: "ヤ",
  ュ: "ユ",
  ョ: "ヨ",
  ッ: "ツ",
  ヮ: "ワ",
  ヵ: "カ",
  ヶ: "ケ",
};

const ROMaji_FRAGMENTS: [RegExp, string][] = [
  [/shi/gi, "シ"],
  [/tsu/gi, "ツ"],
  [/fu/gi, "フ"],
  [/ji/gi, "ジ"],
  [/chi/gi, "チ"],
];

function applySmallKana(s: string): string {
  return s.replace(/[ァィゥェォャュョッヮヵヶ]/g, (ch) => SMALL_KATAKANA[ch] ?? ch);
}

function normalizeVWoBu(s: string): string {
  return s.replace(/ヴ/g, "ブ");
}

function dropLongVowelMarks(s: string): string {
  return s.replace(/ー/g, "");
}

function hiraganaToKatakana(s: string): string {
  return s.replace(/[\u3041-\u3096]/g, (ch) =>
    String.fromCharCode(ch.charCodeAt(0) + 0x60),
  );
}

function romajiHintsToKatakana(s: string): string {
  let out = s;
  for (const [re, kat] of ROMaji_FRAGMENTS) {
    out = out.replace(re, kat);
  }
  return out;
}

export function normalizePersonName(value: string): string {
  let s = value.trim().normalize("NFKC");
  s = s.replace(/\s+/g, "");
  s = romajiHintsToKatakana(s);
  s = hiraganaToKatakana(s);
  s = normalizeVWoBu(s);
  s = applySmallKana(s);
  s = dropLongVowelMarks(s);
  return s.toUpperCase();
}

/** Compare name with optional surname/given name swap (space or 2-char blocks). */
export function normalizePersonNameVariants(value: string): string[] {
  const base = normalizePersonName(value);
  const variants = new Set<string>([base]);
  const parts = value.trim().split(/[\s\u3000]+/).filter(Boolean);
  if (parts.length === 2) {
    variants.add(normalizePersonName(`${parts[1]}${parts[0]}`));
    variants.add(normalizePersonName(`${parts[1]} ${parts[0]}`));
  }
  return [...variants];
}

export function namesMatchNormalized(a: string, b: string): boolean {
  const va = normalizePersonNameVariants(a);
  const vb = normalizePersonNameVariants(b);
  return va.some((x) => vb.some((y) => x === y));
}

export function normalizePhone(value: string | null | undefined): string {
  return (value ?? "").replace(/\D/g, "");
}

export function normalizeEmail(value: string | null | undefined): string {
  return (value ?? "").trim().toLowerCase();
}

/** True when normalized forms are equal or one contains the other (length ≥ 2). */
export function namesLikelySame(a: string, b: string): boolean {
  const va = normalizePersonNameVariants(a);
  const vb = normalizePersonNameVariants(b);
  for (const na of va) {
    for (const nb of vb) {
      if (!na || !nb) continue;
      if (na === nb) return true;
      if (na.length >= 2 && nb.length >= 2) {
        if (na.includes(nb) || nb.includes(na)) return true;
      }
    }
  }
  return false;
}

export function contactsExactlySame(
  resEmail: string,
  resPhone: string,
  gEmail: string,
  gPhone: string,
): boolean {
  const e = Boolean(resEmail && gEmail && resEmail === gEmail);
  const p = Boolean(resPhone && gPhone && resPhone === gPhone);
  if (resEmail && resPhone) return e && p;
  if (resEmail) return e;
  if (resPhone) return p;
  return false;
}

export function contactsClearlyDifferent(
  resEmail: string,
  resPhone: string,
  gEmail: string,
  gPhone: string,
): boolean {
  if (resEmail && gEmail && resEmail !== gEmail) return true;
  if (resPhone && gPhone && resPhone !== gPhone) return true;
  return false;
}