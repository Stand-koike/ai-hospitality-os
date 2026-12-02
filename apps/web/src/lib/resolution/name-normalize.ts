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

const VOWEL_EXPAND: Record<string, string> = {
  ア: "ア",
  イ: "イ",
  ウ: "ウ",
  エ: "エ",
  オ: "オ",
  カ: "ア",
  キ: "イ",
  ク: "ウ",
  ケ: "エ",
  コ: "オ",
  サ: "ア",
  シ: "イ",
  ス: "ウ",
  セ: "エ",
  ソ: "オ",
  タ: "ア",
  チ: "イ",
  ツ: "ウ",
  テ: "エ",
  ト: "オ",
  ナ: "ア",
  ニ: "イ",
  ヌ: "ウ",
  ネ: "エ",
  ノ: "オ",
  ハ: "ア",
  ヒ: "イ",
  フ: "ウ",
  ヘ: "エ",
  ホ: "オ",
  マ: "ア",
  ミ: "イ",
  ム: "ウ",
  メ: "エ",
  モ: "オ",
  ヤ: "ア",
  ユ: "ウ",
  ヨ: "オ",
  ラ: "ア",
  リ: "イ",
  ル: "ウ",
  レ: "エ",
  ロ: "オ",
  ワ: "ウ",
  ン: "ン",
};

function toFullWidthKana(s: string): string {
  return s.replace(/[\uFF61-\uFF9F]/g, (ch) =>
    String.fromCharCode(ch.charCodeAt(0) - 0xFF61 + 0x30A1),
  );
}

function applySmallKana(s: string): string {
  return s.replace(/[ァィゥェォャュョッヮヵヶ]/g, (ch) => SMALL_KATAKANA[ch] ?? ch);
}

function normalizeVWoBu(s: string): string {
  return s.replace(/ヴ/g, "ビ");
}

function expandLongVowelMarks(s: string): string {
  let out = "";
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (ch === "ー" && out.length > 0) {
      const prev = out[out.length - 1];
      const v = VOWEL_EXPAND[prev];
      if (v && v !== "ン") out += v;
      continue;
    }
    out += ch;
  }
  return out;
}

function hiraganaToKatakana(s: string): string {
  return s.replace(/[\u3041-\u3096]/g, (ch) =>
    String.fromCharCode(ch.charCodeAt(0) + 0x60),
  );
}

function normalizeSpaces(s: string): string {
  return s.replace(/[\s\u3000]+/g, "");
}

export function normalizePersonName(value: string): string {
  let s = value.trim().normalize("NFKC");
  s = toFullWidthKana(s);
  s = normalizeSpaces(s);
  s = hiraganaToKatakana(s);
  s = normalizeVWoBu(s);
  s = applySmallKana(s);
  s = expandLongVowelMarks(s);
  return s.toUpperCase();
}

export function normalizePersonNameVariants(value: string): string[] {
  const base = normalizePersonName(value);
  const variants = new Set<string>([base]);
  const parts = value.trim().split(/[\s\u3000]+/).filter(Boolean);
  if (parts.length === 2) {
    variants.add(normalizePersonName(`${parts[1]}${parts[0]}`));
    variants.add(normalizePersonName(`${parts[1]} ${parts[0]}`));
  }
  if (parts.length >= 2) {
    variants.add(normalizePersonName(parts.slice().reverse().join("")));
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

export function namesLikelySame(a: string, b: string): boolean {
  const va = normalizePersonNameVariants(a);
  const vb = normalizePersonNameVariants(b);
  for (const na of va) {
    for (const nb of vb) {
      if (!na || !nb) continue;
      if (na === nb) return true;
      if (na.length >= 3 && nb.length >= 3) {
        if (na.includes(nb) || nb.includes(na)) return true;
      }
    }
  }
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