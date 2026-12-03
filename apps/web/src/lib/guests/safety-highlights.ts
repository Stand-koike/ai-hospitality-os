import type { guestMoments } from "@/db/schema";
import {
  buildStructuredSafetyHeaderLines,
} from "@/lib/allergies/structured-lines";
import {
  listGuestAllergies,
  listPendingAllergyMigrations,
  listUnlinkReviewAllergies,
} from "@/lib/repositories/guest-allergies";
import { migrationPrepLabel } from "@/lib/allergies/structured-lines";
import { structuredLinesFromAllergy } from "@/lib/allergies/structured-lines";

type Moment = typeof guestMoments.$inferSelect;

function linePriority(line: string): number {
  if (line.startsWith("【安全】")) return 0;
  if (line.startsWith("要確認（記録の文章）")) return 1;
  if (line.startsWith("要確認")) return 1;
  if (line.includes("紐付け解除後")) return 2;
  return 3;
}

export function safetyHighlightLines(guestId: string | null | undefined): string[] {
  if (!guestId) return [];
  const active = listGuestAllergies(guestId, { includeUnlinkReview: false });
  const unlink = listUnlinkReviewAllergies(guestId);
  const lines = [
    ...buildStructuredSafetyHeaderLines(active),
    ...unlink.flatMap((r) =>
      structuredLinesFromAllergy(r, { unlinkPrefix: true }).map((l) => l.headerLine),
    ),
  ];
  return [...lines].sort((a, b) => linePriority(a) - linePriority(b));
}

export function migrationHeaderLines(
  guestId: string | null | undefined,
): string[] {
  if (!guestId) return [];
  return listPendingAllergyMigrations(guestId).map((p) =>
    migrationPrepLabel(p.summary),
  );
}

export function safetyBriefLabel(guestId: string | null | undefined): string | null {
  const lines = safetyHighlightLines(guestId);
  return lines[0] ?? null;
}

export function sortSafetyPinnedMoments(moments: Moment[]): Moment[] {
  return [...moments];
}