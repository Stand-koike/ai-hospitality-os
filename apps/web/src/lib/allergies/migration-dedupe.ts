import {
  allergenCodesImpliedByText,
  expandAllergenCodes,
  type AllergenCode,
} from "@/lib/allergies/catalog";
import type { GuestAllergyRow } from "@/lib/repositories/guest-allergies";

function subjectKey(who: string | null | undefined): string {
  const w = who?.trim();
  if (!w || w === "代表者" || w === "不明") return "本人";
  return w;
}

function codesCoveredByRow(row: GuestAllergyRow): Set<AllergenCode | string> {
  const code = row.allergenCode ?? "other";
  const out = new Set<string>([code]);
  for (const e of expandAllergenCodes(code)) {
    out.add(e.code);
  }
  return out;
}

export function legacyMomentCoveredByStructuredAllergies(
  allergies: GuestAllergyRow[],
  summary: string,
  subjectWho: string | null | undefined,
): boolean {
  const required = allergenCodesImpliedByText(summary);
  if (required.size === 0) return false;
  const who = subjectKey(subjectWho);
  const covered = new Set<string>();
  for (const a of allergies) {
    if (a.deletedAt) continue;
    if (subjectKey(a.subjectWho) !== who) continue;
    for (const c of codesCoveredByRow(a)) {
      covered.add(c);
    }
  }
  for (const code of required) {
    if (!covered.has(code)) return false;
  }
  return true;
}