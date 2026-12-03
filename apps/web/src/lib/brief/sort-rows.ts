import type { BriefRow } from "./today";

export type BriefRowSortKey = Pick<
  BriefRow,
  "isRepeatGuest" | "guestResolutionStatus" | "displayName"
>;

/** 当日一覧はリピーターを先頭に。見落とさないことが最優先。 */
export function compareBriefRows(a: BriefRowSortKey, b: BriefRowSortKey): number {
  if (a.isRepeatGuest !== b.isRepeatGuest) {
    return a.isRepeatGuest ? -1 : 1;
  }
  if (a.guestResolutionStatus !== b.guestResolutionStatus) {
    return a.guestResolutionStatus === "unresolved" ? 1 : -1;
  }
  return a.displayName.localeCompare(b.displayName, "ja");
}

export function sortBriefRows(rows: BriefRow[]): BriefRow[] {
  return [...rows].sort(compareBriefRows);
}

export function splitRepeatRows<T extends { isRepeatGuest: boolean }>(
  rows: T[],
): {
  repeats: T[];
  others: T[];
} {
  return {
    repeats: rows.filter((row) => row.isRepeatGuest),
    others: rows.filter((row) => !row.isRepeatGuest),
  };
}
