import {
  formatSafetyLabel,
  listSafetyMoments,
} from "@/lib/repositories/moments";

/** 【安全】行（subject_who 付き）をゲスト単位で全件返す。 */
export function safetyHighlightLines(guestId: string | null | undefined): string[] {
  if (!guestId) return [];
  return listSafetyMoments(guestId).map((m) =>
    formatSafetyLabel(m.summary, m.subjectWho),
  );
}

export function safetyBriefLabel(guestId: string | null | undefined): string | null {
  const lines = safetyHighlightLines(guestId);
  if (lines.length === 0) return null;
  if (lines.length === 1) return lines[0];
  return `${lines[0]} ほか${lines.length - 1}件`;
}