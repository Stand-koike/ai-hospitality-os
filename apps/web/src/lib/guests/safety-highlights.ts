import {
  allergySuspectLine,
  isSafetyMoment,
  unlinkReviewSafetyLine,
} from "@/lib/moments/safety";
import {
  formatSafetyLabel,
  listMomentsForGuest,
} from "@/lib/repositories/moments";

/** 安全ボックス用の行（【安全】・要確認・紐付け解除後） */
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
  return lines;
}

export function safetyBriefLabel(guestId: string | null | undefined): string | null {
  const lines = safetyHighlightLines(guestId);
  if (lines.length === 0) return null;
  if (lines.length === 1) return lines[0];
  return `${lines[0]} ほか${lines.length - 1}件`;
}