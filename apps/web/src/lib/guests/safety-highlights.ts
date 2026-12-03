import { buildAvoidSafetyLines } from "@/lib/repositories/guest-avoid";

export function safetyHighlightLines(guestId: string | null | undefined): string[] {
  if (!guestId) return [];
  return buildAvoidSafetyLines(guestId);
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