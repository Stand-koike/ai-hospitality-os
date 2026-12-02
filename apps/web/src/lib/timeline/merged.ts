import type { MomentCategoryId } from "@/db/schema";
import { getCategoryDef } from "@/lib/moments/categories";
import { listMomentsForGuest } from "@/lib/repositories/moments";
import { listTimelineForGuest } from "@/lib/repositories/timeline";

export type MergedTimelineEntry =
  | {
      kind: "staff_note";
      id: string;
      occurredAt: string;
      recordedAt: string;
      body: string;
      createdBy: string | null;
      relatedReservationId: string | null;
      unlinkReview: boolean;
    }
  | {
      kind: "guest_moment";
      id: string;
      occurredAt: string;
      recordedAt: string;
      categoryId: MomentCategoryId;
      categoryLabel: string;
      summary: string;
      detail: string | null;
      presetKey: string | null;
      createdBy: string | null;
      relatedReservationId: string | null;
      unlinkReview: boolean;
    };

export function listMergedTimelineForGuest(guestId: string): MergedTimelineEntry[] {
  const notes = listTimelineForGuest(guestId).map(
    (e): MergedTimelineEntry => ({
      kind: "staff_note",
      id: e.id,
      occurredAt: e.occurredAt,
      recordedAt: e.recordedAt,
      body: e.body,
      createdBy: e.createdBy,
      relatedReservationId: e.relatedReservationId,
      unlinkReview: e.unlinkReview === 1,
    }),
  );

  const moments = listMomentsForGuest(guestId).map((m): MergedTimelineEntry => {
    const def = getCategoryDef(m.categoryId);
    return {
      kind: "guest_moment",
      id: m.id,
      occurredAt: m.occurredAt,
      recordedAt: m.recordedAt,
      categoryId: m.categoryId,
      categoryLabel: def?.label ?? m.categoryId,
      summary: m.summary,
      detail: m.detail,
      presetKey: m.presetKey,
      createdBy: m.createdBy,
      relatedReservationId: m.relatedReservationId,
      unlinkReview: m.unlinkReview === 1,
    };
  });

  return [...notes, ...moments].sort((a, b) =>
    a.occurredAt.localeCompare(b.occurredAt),
  );
}