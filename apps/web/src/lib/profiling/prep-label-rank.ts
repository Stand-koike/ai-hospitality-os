/** Prep チェックリスト行の表示優先度（0=最上段） */
export function prepSafetyRank(label: string): 0 | 1 | 2 | 3 | 4 {
  if (label.includes("【安全】") && !label.includes("紐付け解除後")) return 0;
  if (label.startsWith("要確認") && !label.includes("紐付け解除後")) return 1;
  if (label.startsWith("制限:")) return 2;
  if (label.includes("紐付け解除後")) return 3;
  return 4;
}

export function isUncappedPrepLabel(label: string): boolean {
  return prepSafetyRank(label) <= 3;
}

export function normalizePrepDedupeKey(label: string): string {
  return label
    .replace(/ — 厨房・客室に必ず伝える$/u, "")
    .replace(/\s+/g, "")
    .toLowerCase();
}