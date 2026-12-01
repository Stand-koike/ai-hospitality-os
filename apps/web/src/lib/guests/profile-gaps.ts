import {
  GAP_TARGET_CATEGORIES,
  type MomentCategoryDef,
} from "@/lib/moments/categories";
import { isNewGuestForProfiling } from "@/lib/guests/is-new-guest";
import { latestMomentsByCategory } from "@/lib/repositories/moments";

export type ProfileGaps = {
  isNewGuest: boolean;
  gaps: { categoryId: string; label: string }[];
  recordedCount: number;
  targetCategoryCount: number;
  profileGapCount: number;
};

export function buildProfileGaps(guestId: string): ProfileGaps {
  const isNewGuest = isNewGuestForProfiling(guestId);
  const latest = latestMomentsByCategory(guestId);
  const recordedCategories = new Set<string>();
  for (const c of GAP_TARGET_CATEGORIES) {
    if (latest.has(c.id)) recordedCategories.add(c.id);
  }

  const gaps: { categoryId: string; label: string }[] = [];
  if (isNewGuest) {
    for (const c of GAP_TARGET_CATEGORIES) {
      if (!recordedCategories.has(c.id)) {
        gaps.push({ categoryId: c.id, label: c.label });
      }
    }
  }

  return {
    isNewGuest,
    gaps,
    recordedCount: recordedCategories.size,
    targetCategoryCount: GAP_TARGET_CATEGORIES.length,
    profileGapCount: gaps.length,
  };
}

export function categoryDefsForUi(): MomentCategoryDef[] {
  return GAP_TARGET_CATEGORIES;
}