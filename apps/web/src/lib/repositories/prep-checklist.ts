import { eq } from "drizzle-orm";
import { prepChecklistItems } from "@/db/schema";
import { getDb } from "@/db/client";
import { draftPrepRules } from "@/lib/profiling/prep-rules";
import { newId } from "@/lib/ids";
import { listMomentsForGuest } from "@/lib/repositories/moments";
import { nowIso } from "@/lib/time";

export type PrepChecklistRow = {
  id: string;
  reservationId: string;
  guestId: string;
  label: string;
  sourceMomentId: string;
  sourceExcerpt: string;
  sortOrder: number;
  checkedAt: string | null;
  checkedBy: string | null;
  categoryId?: string;
};

export function listPrepChecklistForReservation(
  reservationId: string,
): PrepChecklistRow[] {
  return getDb()
    .select()
    .from(prepChecklistItems)
    .where(eq(prepChecklistItems.reservationId, reservationId))
    .orderBy(prepChecklistItems.sortOrder)
    .all()
    .map((r) => ({
      id: r.id,
      reservationId: r.reservationId,
      guestId: r.guestId,
      label: r.label,
      sourceMomentId: r.sourceMomentId,
      sourceExcerpt: r.sourceExcerpt,
      sortOrder: r.sortOrder,
      checkedAt: r.checkedAt,
      checkedBy: r.checkedBy,
    }));
}

export function ensurePrepChecklistRows(
  guestId: string,
  reservationId: string,
): void {
  const existing = listPrepChecklistForReservation(reservationId);
  const drafts = draftPrepRules(guestId, reservationId);
  if (drafts.length === 0) return;
  const momentIds = new Set(listMomentsForGuest(guestId).map((m) => m.id));
  const validDrafts = drafts.filter((d) => momentIds.has(d.sourceMomentId));
  if (validDrafts.length === 0) return;

  if (existing.length > 0) return;

  const now = nowIso();
  for (const d of validDrafts) {
    getDb()
      .insert(prepChecklistItems)
      .values({
        id: newId(),
        reservationId,
        guestId,
        label: d.label,
        sourceMomentId: d.sourceMomentId,
        sourceExcerpt: d.sourceExcerpt,
        sortOrder: d.sortOrder,
        checkedAt: null,
        checkedBy: null,
        createdAt: now,
      })
      .run();
  }
}

export function togglePrepChecklistItem(
  itemId: string,
  staffName: string,
  checked: boolean,
) {
  const now = nowIso();
  getDb()
    .update(prepChecklistItems)
    .set({
      checkedAt: checked ? now : null,
      checkedBy: checked ? staffName : null,
    })
    .where(eq(prepChecklistItems.id, itemId))
    .run();
}