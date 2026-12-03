import {
  allergySuspectLine,
  healthAllergySuspectLine,
  isSafetyMoment,
  safetyLineForFreeMemo,
  unlinkReviewDisplay,
  unlinkReviewDisplayForTimelineBody,
} from "@/lib/moments/safety";
import type { guestMoments } from "@/db/schema";

type Moment = typeof guestMoments.$inferSelect;
import {
  formatSafetyLabel,
  listMomentsForGuest,
} from "@/lib/repositories/moments";
import { listTimelineForGuest } from "@/lib/repositories/timeline";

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
      const d = unlinkReviewDisplay(m);
      if (d?.safetyBoxLine) lines.push(d.safetyBoxLine);
      continue;
    }
    if (isSafetyMoment(m)) {
      lines.push(formatSafetyLabel(m.summary, m.subjectWho));
      continue;
    }
    const healthSuspect = healthAllergySuspectLine(m);
    if (healthSuspect) {
      lines.push(healthSuspect);
      continue;
    }
    const suspect = allergySuspectLine(m);
    if (suspect) lines.push(suspect);
  }
  for (const t of listTimelineForGuest(guestId)) {
    if (t.unlinkReview === 1) {
      const d = unlinkReviewDisplayForTimelineBody(t.body);
      if (d.safetyBoxLine) lines.push(d.safetyBoxLine);
    } else {
      const memo = safetyLineForFreeMemo(t.body);
      if (memo) lines.push(memo);
    }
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
    const tier = (m: Moment) => {
      if (m.unlinkReview === 1) {
        const d = unlinkReviewDisplay(m);
        if (d?.tier === "severe_safety") return 0;
        if (d?.tier === "suspect") return 1;
        return 3;
      }
      return isSafetyMoment(m) ? 0 : allergySuspectLine(m) ? 1 : 2;
    };
    return tier(a) - tier(b);
  });
}