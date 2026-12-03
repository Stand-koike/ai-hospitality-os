/** Prep チェックリスト行の表示優先度（0=最上段） */
export function prepSafetyRank(label: string): 0 | 1 | 2 {
  if (label.includes("【安全】")) return 0;
  if (label.startsWith("要確認")) return 1;
  return 2;
}

export function isUncappedPrepLabel(label: string): boolean {
  return prepSafetyRank(label) <= 1;
}

export function normalizePrepDedupeKey(label: string): string {
  return label
    .replace(/ — 厨房・客室に必ず伝える$/u, "")
    .replace(/\s+/g, "")
    .toLowerCase();
}