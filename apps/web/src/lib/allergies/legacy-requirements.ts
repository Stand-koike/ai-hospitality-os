import type { AllergenCode } from "@/lib/allergies/catalog";
import type { GuestAllergyRow } from "@/lib/repositories/guest-allergies";

export type LegacyClauseRequirement = {
  who: string;
  codes: AllergenCode[];
};

const CLAUSE_SPLIT = /[、，;；]/u;

const NEGATION_IN_CLAUSE = /(なし|ない|除く|以外|食べられる|大丈夫|特にない)/u;

const PERSON_PATTERNS: { re: RegExp; who: string }[] = [
  { re: /長女/u, who: "長女" },
  { re: /長男/u, who: "長男" },
  { re: /次女/u, who: "次女" },
  { re: /次男/u, who: "次男" },
  { re: /子ども|子供/u, who: "子ども" },
  { re: /本人/u, who: "本人" },
  { re: /代表/u, who: "代表者" },
  { re: /同行/u, who: "同行者" },
];

const ALLERGEN_SCAN: { re: RegExp; code: AllergenCode }[] = [
  { re: /えび|海老|エビ/i, code: "ebi" },
  { re: /かに|蟹|カニ/i, code: "kani" },
  { re: /甲殻類|shellfish/i, code: "koukaku" },
  { re: /落花生|ピーナッツ|peanut/i, code: "rakkasei" },
  { re: /くるみ|胡桃/i, code: "kurumi" },
  { re: /ナッツ(?!.*くるみ)/i, code: "kurumi" },
  { re: /そば|蕎麦/i, code: "soba" },
  { re: /さば|サバ/i, code: "saba" },
  { re: /卵|たまご|egg/i, code: "tamago" },
  { re: /乳|牛乳|ヨーグルト|milk/i, code: "nyuu" },
  { re: /小麦|こむぎ|wheat/i, code: "komugi" },
  { re: /牡蠣|かき(?!\w)/i, code: "kaki" },
  { re: /帆立|ほたて/i, code: "hotate" },
  { re: /いか|イカ/i, code: "ika" },
];

function defaultWho(subjectWho: string | null | undefined): string {
  const w = subjectWho?.trim();
  if (!w || w === "代表者") return "本人";
  return w;
}

function whoInClause(clause: string, fallback: string): string {
  for (const { re, who } of PERSON_PATTERNS) {
    if (re.test(clause)) return who;
  }
  return fallback;
}

function codesInClause(clause: string): AllergenCode[] {
  const out = new Set<AllergenCode>();
  if (/甲殻類|shellfish/i.test(clause)) {
    out.add("ebi");
    out.add("kani");
    return [...out];
  }
  for (const { re, code } of ALLERGEN_SCAN) {
    if (re.test(clause)) out.add(code);
  }
  return [...out];
}

/** 自由文から (人物×アレルゲン) 要件を抽出（部分一致での自動消込禁止） */
export function legacyClauseRequirements(
  text: string,
  subjectWho: string | null | undefined,
): LegacyClauseRequirement[] {
  const trimmed = text.trim();
  if (!trimmed) return [];
  const fallback = defaultWho(subjectWho);
  const parts = trimmed.split(CLAUSE_SPLIT).map((p) => p.trim()).filter(Boolean);
  const chunks = parts.length > 0 ? parts : [trimmed];
  const reqs: LegacyClauseRequirement[] = [];

  for (const clause of chunks) {
    if (NEGATION_IN_CLAUSE.test(clause) && /アレルギー|NG|不可|だめ|ダメ/u.test(clause)) {
      continue;
    }
    if (/(なし|ない|除く|以外|食べられる|大丈夫|特にない)/u.test(clause) && !/アレルギー/u.test(clause)) {
      continue;
    }
    const codes = codesInClause(clause);
    if (codes.length === 0) continue;
  if (/(なし|ない|除く|以外)/u.test(clause) && codes.length === 0) continue;
    const who = whoInClause(clause, fallback);
    if (/(本人|代表).{0,8}(なし|ない|無し)/u.test(clause)) continue;
    reqs.push({ who, codes });
  }

  if (reqs.length === 0) {
    const codes = codesInClause(trimmed);
    if (codes.length > 0 && !/(なし|ない|特にない)/u.test(trimmed)) {
      reqs.push({ who: fallback, codes });
    }
  }
  return reqs;
}

function subjectKey(who: string | null | undefined): string {
  const w = who?.trim();
  if (!w) return "本人";
  if (w === "代表者") return "本人";
  return w;
}

/** 構造化1行が要件コードを満たすか（甲殻類はえび+かに両方 or koukaku 行） */
function rowSatisfiesCode(row: GuestAllergyRow, code: AllergenCode): boolean {
  const c = row.allergenCode ?? "other";
  if (c === "koukaku" && (code === "ebi" || code === "kani")) return true;
  if (c === code) return true;
  return false;
}

function requirementSatisfied(
  allergies: GuestAllergyRow[],
  req: LegacyClauseRequirement,
): boolean {
  const who = subjectKey(req.who);
  for (const code of req.codes) {
    const ok = allergies.some(
      (a) =>
        !a.deletedAt &&
        a.unlinkReview === 0 &&
        subjectKey(a.subjectWho) === who &&
        rowSatisfiesCode(a, code),
    );
    if (!ok) return false;
  }
  return true;
}

export function legacyTextFullyCoveredByStructured(
  allergies: GuestAllergyRow[],
  summary: string,
  subjectWho: string | null | undefined,
): boolean {
  const reqs = legacyClauseRequirements(summary, subjectWho);
  if (reqs.length === 0) return false;
  return reqs.every((r) => requirementSatisfied(allergies, r));
}