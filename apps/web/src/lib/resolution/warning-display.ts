import type { SimilarGuestWarning } from "./name-warnings";
import { normalizePersonName } from "./name-normalize";

const DANGER_REASONS = new Set<SimilarGuestWarning["reason"]>([
  "name_exact_different_contact",
  "contact_match_different_name",
]);

export function partitionNameWarnings(warnings: SimilarGuestWarning[]) {
  const danger = warnings.filter((w) => DANGER_REASONS.has(w.reason));
  const similar = warnings.filter((w) => !DANGER_REASONS.has(w.reason));

  const byNorm = new Map<string, SimilarGuestWarning[]>();
  for (const w of similar) {
    const key = normalizePersonName(w.displayName);
    const list = byNorm.get(key) ?? [];
    list.push(w);
    byNorm.set(key, list);
  }

  const similarGroups = [...byNorm.values()].map((group) => ({
    displayName: group[0].displayName,
    count: group.length,
    detail: group[0].detail,
  }));

  return { danger, similarGroups };
}

export function nameWarningsSectionTitle(warnings: SimilarGuestWarning[]): string {
  if (warnings.length === 0) return "同姓同名・表記ゆれの注意";
  const reasons = new Set(warnings.map((w) => w.reason));
  if (reasons.size === 1 && reasons.has("contact_match_different_name")) {
    return "前回の記録と連絡先が一致";
  }
  if (reasons.size === 1 && reasons.has("name_exact_different_contact")) {
    return "同じお名前で連絡先が異なる登録";
  }
  return "同姓同名・表記ゆれの注意";
}