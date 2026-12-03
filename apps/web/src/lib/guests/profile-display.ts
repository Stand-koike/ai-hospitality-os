import { getCategoryDef } from "@/lib/moments/categories";
import { discardRequiresAdmin, isSafetyMoment } from "@/lib/moments/safety";
import { duplicatePeerSafetyContentLine } from "@/lib/resolution/duplicate-guest-hints";
import {
  formatSafetyLabel,
  listHiddenMomentsForGuest,
  listMomentsForGuest,
} from "@/lib/repositories/moments";
import { listTimelineForGuest } from "@/lib/repositories/timeline";
import { safetyHighlightLines } from "./safety-highlights";
import type { ProfileCareMomentLine } from "./profile-display-format";
import { normalizePrepDedupeKey } from "@/lib/profiling/prep-label-rank";
import { duplicatePeerSafetyConfirmMeta } from "@/lib/resolution/duplicate-guest-hints";

export type { ProfileCareMomentLine } from "./profile-display-format";

function dedupeSafetyHeaderLines(lines: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const line of lines) {
    const key = line.startsWith("別の記録にも【安全】:")
      ? `peer:${line.slice(line.indexOf(":") + 1).trim().slice(0, 96)}`
      : normalizePrepDedupeKey(line);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(line);
  }
  return out;
}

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
  const peerConfirm = duplicatePeerSafetyConfirmMeta(guestId);
  const safetyLines = dedupeSafetyHeaderLines([
    ...(peerContent ? [peerContent] : []),
    ...(peerConfirm ? [peerConfirm.label] : []),
    ...safetyHighlightLines(guestId),
  ]);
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