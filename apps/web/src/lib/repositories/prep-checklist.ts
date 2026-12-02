import { eq } from "drizzle-orm";
import { prepChecklistItems } from "@/db/schema";
import { getDb } from "@/db/client";
import { draftPrepRules } from "@/lib/profiling/prep-rules";
import { newId } from "@/lib/ids";
import { listMomentsForGuest } from "@/lib/repositories/moments";
import { appendRepeatMatchDecisionLog } from "@/lib/repositories/decision-log";
import { getReservationById } from "@/lib/repositories/reservations";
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

function getPrepItemById(itemId: string) {
  return getDb()
    .select()
    .from(prepChecklistItems)
    .where(eq(prepChecklistItems.id, itemId))
    .get();
}

export function syncPrepChecklistRows(
  guestId: string,
  reservationId: string,
): void {
  const reservation = getReservationById(reservationId);
  const drafts = draftPrepRules(guestId, reservationId, reservation);
  if (drafts.length === 0) return;
  const momentIds = new Set(listMomentsForGuest(guestId).map((m) => m.id));
  const validDrafts = drafts.filter((d) => momentIds.has(d.sourceMomentId));
  if (validDrafts.length === 0) return;

  const existing = listPrepChecklistForReservation(reservationId);
  const bySource = new Map(
    existing.map((e) => [`${e.sourceMomentId}::${e.label}`, e]),
  );
  const now = nowIso();

  for (const d of validDrafts) {
    const prev = bySource.get(`${d.sourceMomentId}::${d.label}`);
    if (!prev) {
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
      continue;
    }
    if (!prev.checkedAt && prev.label !== d.label) {
      getDb()
        .update(prepChecklistItems)
        .set({
          label: d.label,
          sourceExcerpt: d.sourceExcerpt,
          sortOrder: d.sortOrder,
        })
        .where(eq(prepChecklistItems.id, prev.id))
        .run();
    }
  }
}

export function ensurePrepChecklistRows(
  guestId: string,
  reservationId: string,
): void {
  syncPrepChecklistRows(guestId, reservationId);
}

export function togglePrepChecklistItem(
  itemId: string,
  staffName: string,
  checked: boolean,
  scope?: { guestId: string; reservationId: string },
) {
  const row = getPrepItemById(itemId);
  if (!row) throw new Error("item not found");
  if (
    scope &&
    (row.guestId !== scope.guestId || row.reservationId !== scope.reservationId)
  ) {
    throw new Error("scope mismatch");
  }
  const now = nowIso();
  getDb()
    .update(prepChecklistItems)
    .set({
      checkedAt: checked ? now : null,
      checkedBy: checked ? staffName : null,
    })
    .where(eq(prepChecklistItems.id, itemId))
    .run();

  const res = getReservationById(row.reservationId);
  if (res) {
    appendRepeatMatchDecisionLog({
      reservationId: row.reservationId,
      candidateGuestId: row.guestId,
      action: checked ? "prep_checked" : "prep_unchecked",
      decidedBy: staffName,
      detail: { itemId, label: row.label },
    });
  }
}

export function deletePrepChecklistForReservation(reservationId: string) {
  getDb()
    .delete(prepChecklistItems)
    .where(eq(prepChecklistItems.reservationId, reservationId))
    .run();
}