import {
  allergySuspectLine,
  isSafetyMoment,
  unlinkReviewSafetyLine,
} from "@/lib/moments/safety";
import type { guestMoments } from "@/db/schema";

type Moment = typeof guestMoments.$inferSelect;
import {
  formatSafetyLabel,
  listMomentsForGuest,
} from "@/lib/repositories/moments";

/** 安全ボックス用の行（【安全】・要確認・紐付け解除後） */
function linePriority(line: string): number {
  if (line.startsWith("【安全】")) return 0;
  if (line.startsWith("要確認")) return 1;
  if (line.includes("紐付け解除後")) return 2;
  return 3;
}

export function safetyHighlightLines(guestId: string | null | undefined): string[] {
  if (!guestId) return [];
  const lines: string[] = [];
  for (const m of listMomentsForGuest(guestId)) {
    if (m.visibility !== "normal") continue;
    if (m.unlinkReview === 1) {
      const lr = unlinkReviewSafetyLine(m);
      if (lr) lines.push(lr);
      continue;
    }
    if (isSafetyMoment(m)) {
      lines.push(formatSafetyLabel(m.summary, m.subjectWho));
      continue;
    }
    const suspect = allergySuspectLine(m);
    if (suspect) lines.push(suspect);
  }
  return [...lines].sort((a, b) => linePriority(a) - linePriority(b));
}

/** Brief 到着行の折りたたみ禁止 — 複数行は呼び出し側で safetyLines として表示 */
export function safetyBriefLabel(guestId: string | null | undefined): string | null {
  const lines = safetyHighlightLines(guestId);
  if (lines.length === 0) return null;
  return lines[0] ?? null;
}

export function sortSafetyPinnedMoments(moments: Moment[]): Moment[] {
  return [...moments].sort((a, b) => {
    const sa = isSafetyMoment(a) ? 0 : allergySuspectLine(a) ? 1 : 2;
    const sb = isSafetyMoment(b) ? 0 : allergySuspectLine(b) ? 1 : 2;
    return sa - sb;
  });
}