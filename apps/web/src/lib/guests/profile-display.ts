import { getCategoryDef } from "@/lib/moments/categories";
import { isSafetyMoment } from "@/lib/moments/safety";
import {
  formatSafetyLabel,
  listHiddenMomentsForGuest,
  listMomentsForGuest,
} from "@/lib/repositories/moments";
import { listTimelineForGuest } from "@/lib/repositories/timeline";
import { safetyHighlightLines } from "./safety-highlights";
import type { ProfileCareMomentLine } from "./profile-display-format";

export type { ProfileCareMomentLine } from "./profile-display-format";

const CARE_MEAL_CATEGORIES = new Set([
  "food_drink",
  "health_allergy",
  "avoid_dislikes",
  "health_other",
  "health_diet",
]);

export function buildGuestProfileDisplay(guestId: string) {
  const moments = listMomentsForGuest(guestId);
  const safetyLines = safetyHighlightLines(guestId);
  const unlinkReviewLines = [
    ...moments
      .filter((m) => m.unlinkReview === 1)
      .map((m) => ({
        id: m.id,
        summary: m.summary,
        categoryLabel: getCategoryDef(m.categoryId)?.label ?? m.categoryId,
        recordedAt: m.recordedAt,
        createdBy: m.createdBy,
      })),
    ...listTimelineForGuest(guestId)
      .filter((t) => t.unlinkReview === 1)
      .map((t) => ({
        id: t.id,
        summary: t.body,
        categoryLabel: "タイムライン",
        recordedAt: t.recordedAt,
        createdBy: t.createdBy,
        timeline: true as const,
      })),
  ];

  const careMealMoments: ProfileCareMomentLine[] = moments
    .filter((m) => m.unlinkReview === 0)
    .filter((m) => CARE_MEAL_CATEGORIES.has(m.categoryId))
    .map((m) => ({
      id: m.id,
      categoryLabel: getCategoryDef(m.categoryId)?.label ?? m.categoryId,
      summary: m.summary,
      subjectWho: m.subjectWho,
      recordedAt: m.recordedAt,
      createdBy: m.createdBy,
      safetyLabel: isSafetyMoment(m)
        ? formatSafetyLabel(m.summary, m.subjectWho)
        : null,
      unlinkReview: m.unlinkReview === 1,
    }));

  const hiddenMoments = listHiddenMomentsForGuest(guestId).map((m) => ({
    id: m.id,
    summary: m.summary,
    categoryLabel: getCategoryDef(m.categoryId)?.label ?? m.categoryId,
    recordedAt: m.recordedAt,
    createdBy: m.createdBy,
  }));

  return { safetyLines, unlinkReviewLines, careMealMoments, hiddenMoments };
}