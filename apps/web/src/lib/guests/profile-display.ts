import { getCategoryDef } from "@/lib/moments/categories";
import { discardRequiresAdmin, isSafetyMoment } from "@/lib/moments/safety";
import {
  duplicatePeerSafetyConfirmLine,
  duplicatePeerSafetyContentLine,
} from "@/lib/resolution/duplicate-guest-hints";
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
  const peerContent = duplicatePeerSafetyContentLine(guestId);
  const peerConfirm = duplicatePeerSafetyConfirmLine(guestId);
  const safetyLines = [
    ...(peerContent ? [peerContent] : []),
    ...(peerConfirm ? [peerConfirm] : []),
    ...safetyHighlightLines(guestId),
  ];
  const unlinkReviewLines = [
    ...moments
      .filter((m) => m.unlinkReview === 1)
      .map((m) => ({
        id: m.id,
        summary: m.summary,
        categoryLabel: getCategoryDef(m.categoryId)?.label ?? m.categoryId,
        recordedAt: m.recordedAt,
        createdBy: m.createdBy,
        adminDiscardOnly: discardRequiresAdmin(m),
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
        adminDiscardOnly: discardRequiresAdmin({
          categoryId: "other_notable",
          summary: t.body,
          visibility: "normal",
          subjectWho: null,
        }),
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