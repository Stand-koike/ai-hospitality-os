import { getCategoryDef } from "@/lib/moments/categories";
import {
  listHiddenMomentsForGuest,
  listMomentsForGuest,
} from "@/lib/repositories/moments";
import { buildConsolidatedSafetyLines } from "./safety-display";
import type { ProfileCareMomentLine } from "./profile-display-format";

export type { ProfileCareMomentLine } from "./profile-display-format";

const CARE_CATEGORIES = new Set(["favorite", "memory", "anniversary"]);

export function buildGuestProfileDisplay(guestId: string) {
  const moments = listMomentsForGuest(guestId);
  const safetyLines = buildConsolidatedSafetyLines(guestId);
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
      unlinkReview: false,
    }));

  return {
    safetyLines,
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