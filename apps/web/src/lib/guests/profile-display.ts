import { getCategoryDef } from "@/lib/moments/categories";
import { freeTextMayMentionAllergy } from "@/lib/allergies/catalog";
import {
  discardRequiresAdmin,
  isExactAllergyNegationOnly,
  isSafetyMoment,
} from "@/lib/moments/safety";
import {
  formatSafetyLabel,
  listHiddenMomentsForGuest,
  listMomentsForGuest,
} from "@/lib/repositories/moments";
import { pendingAllergyMigrationRecordIds } from "@/lib/repositories/guest-allergies";
import { listTimelineForGuest } from "@/lib/repositories/timeline";
import { buildConsolidatedSafetyLines } from "./safety-display";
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
  const pendingMigrationIds = pendingAllergyMigrationRecordIds(guestId);
  const safetyLines = buildConsolidatedSafetyLines(guestId);
  const unlinkReviewLines = [
    ...moments
      .filter((m) => m.unlinkReview === 1)
      .map((m) => ({
        id: m.id,
        summary: m.summary,
        categoryLabel: getCategoryDef(m.categoryId)?.label ?? m.categoryId,
        recordedAt: m.recordedAt,
        createdBy: m.createdBy,
        adminDiscardOnly:
          discardRequiresAdmin(m) || pendingMigrationIds.has(m.id),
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
        adminDiscardOnly:
          discardRequiresAdmin({
            categoryId: "other_notable",
            summary: t.body,
            visibility: "normal",
            subjectWho: null,
          }) ||
          freeTextMayMentionAllergy(t.body) ||
          isExactAllergyNegationOnly(t.body) ||
          pendingMigrationIds.has(t.id),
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