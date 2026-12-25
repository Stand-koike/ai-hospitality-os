import { buildAvoidSafetyLines } from "@/lib/repositories/guest-avoid";
import { listAllergyMomentsForGuest } from "./allergy-moments";

export function safetyHighlightLines(guestId: string | null | undefined): string[] {
  if (!guestId) return [];
  const allergyLines = listAllergyMomentsForGuest(guestId).map((m) => {
    const who =
      m.subjectWho && m.subjectWho !== "本人" ? `（${m.subjectWho}）` : "";
    return `【避けたい】${m.summary}${who}（「${m.categoryLabel}」の記録）`;
  });
  return [...buildAvoidSafetyLines(guestId), ...allergyLines];
}

export function migrationHeaderLines(): string[] {
  return [];
}

export function safetyBriefLabel(guestId: string | null | undefined): string | null {
  const lines = safetyHighlightLines(guestId);
  return lines[0] ?? null;
}

export function sortSafetyPinnedMoments<T>(moments: T[]): T[] {
  return [...moments];
}