/** Normalize personal names / kana for fuzzy comparison (Japan). */
export function normalizePersonName(value: string): string {
  let s = value.trim().normalize("NFKC");
  s = s.replace(/\s+/g, "");
  s = hiraganaToKatakana(s);
  return s.toUpperCase();
}

function hiraganaToKatakana(s: string): string {
  return s.replace(/[\u3041-\u3096]/g, (ch) =>
    String.fromCharCode(ch.charCodeAt(0) + 0x60),
  );
}

export function normalizePhone(value: string | null | undefined): string {
  return (value ?? "").replace(/\D/g, "");
}

export function normalizeEmail(value: string | null | undefined): string {
  return (value ?? "").trim().toLowerCase();
}

/** True when normalized forms are equal or one contains the other (length ≥ 2). */
export function namesLikelySame(a: string, b: string): boolean {
  const na = normalizePersonName(a);
  const nb = normalizePersonName(b);
  if (!na || !nb) return false;
  if (na === nb) return true;
  if (na.length >= 2 && nb.length >= 2) {
    if (na.includes(nb) || nb.includes(na)) return true;
  }
  return false;
}