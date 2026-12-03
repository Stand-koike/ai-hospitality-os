import { getCategoryDef } from "@/lib/moments/categories";
import {
  listHiddenMomentsForGuest,
  listMomentsForGuest,
} from "@/lib/repositories/moments";
import { listTimelineForGuest } from "@/lib/repositories/timeline";
import { buildConsolidatedSafetyLines } from "./safety-display";
import type { ProfileCareMomentLine } from "./profile-display-format";

export type { ProfileCareMomentLine } from "./profile-display-format";

const CARE_CATEGORIES = new Set(["favorite", "memory", "anniversary"]);

export function buildGuestProfileDisplay(guestId: string) {
  const moments = listMomentsForGuest(guestId);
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
        adminDiscardOnly: false,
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
        adminDiscardOnly: false,
      })),
  ];

  const careMealMoments: ProfileCareMomentLine[] = moments
    .filter((m) => m.unlinkReview === 0)
    .filter((m) => CARE_CATEGORIES.has(m.categoryId))
    .map((m) => ({
      id: m.id,
      categoryLabel: getCategoryDef(m.categoryId)?.label ?? m.categoryId,
      summary: m.summary,
      subjectWho: m.subjectWho,
      recordedAt: m.recordedAt,
      createdBy: m.createdBy,
      safetyLabel: null,
      unlinkReview: m.unlinkReview === 1,
    }));

  return {
    safetyLines,
    unlinkReviewLines,
    careMealMoments,
    hiddenMoments: listHiddenMomentsForGuest(guestId).map((m) => ({
      id: m.id,
      summary: m.summary,
      categoryLabel: getCategoryDef(m.categoryId)?.label ?? m.categoryId,
      recordedAt: m.recordedAt,
      createdBy: m.createdBy,
    })),
  };
}