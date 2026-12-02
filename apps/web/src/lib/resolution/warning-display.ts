import type { SimilarGuestWarning } from "./name-warnings";
import { normalizePersonName } from "./name-normalize";

const DANGER_REASONS = new Set<SimilarGuestWarning["reason"]>([
  "name_exact_different_contact",
  "contact_match_different_name",
]);

export type DangerWarningLine =
  | { kind: "single"; warning: SimilarGuestWarning }
  | {
      kind: "collapsed";
      displayName: string;
      count: number;
      detail: string;
    };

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

  const exactByName = new Map<string, SimilarGuestWarning[]>();
  const otherDanger: SimilarGuestWarning[] = [];
  for (const w of danger) {
    if (w.reason === "name_exact_different_contact") {
      const key = normalizePersonName(w.displayName);
      const list = exactByName.get(key) ?? [];
      list.push(w);
      exactByName.set(key, list);
    } else {
      otherDanger.push(w);
    }
  }

  const dangerLines: DangerWarningLine[] = [];
  for (const w of otherDanger) {
    dangerLines.push({ kind: "single", warning: w });
  }
  for (const [, group] of exactByName) {
    if (group.length > 1) {
      dangerLines.push({
        kind: "collapsed",
        displayName: group[0].displayName,
        count: group.length,
        detail:
          "同じお名前で連絡先が異なる登録があります。別人の可能性を確認してください。",
      });
    } else {
      dangerLines.push({ kind: "single", warning: group[0] });
    }
  }

  return { dangerLines, similarGroups };
}

export function nameWarningsSectionTitle(warnings: SimilarGuestWarning[]): string {
  if (warnings.length === 0) return "同姓同名・表記ゆれの注意";
  const reasons = new Set(warnings.map((w) => w.reason));
  if (reasons.size === 1 && reasons.has("contact_match_different_name")) {
    return "前回の記録と連絡先が一致";
  }
  if (
    reasons.size === 1 &&
    reasons.has("name_exact_different_contact")
  ) {
    return "同じお名前で連絡先が異なる登録";
  }
  return "同姓同名・表記ゆれの注意";
}