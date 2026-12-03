import { eq } from "drizzle-orm";
import { prepChecklistItems } from "@/db/schema";
import { getDb } from "@/db/client";
import {
  PEER_SAFETY_CONFIRM_SOURCE,
  PEER_SAFETY_CONTENT_SOURCE,
  draftPrepRules,
} from "@/lib/profiling/prep-rules";
import {
  isUncappedPrepLabel,
  prepSafetyRank,
} from "@/lib/profiling/prep-label-rank";
import { newId } from "@/lib/ids";
import { listMomentsForGuest } from "@/lib/repositories/moments";
import { listTimelineForGuest } from "@/lib/repositories/timeline";
import { listGuestAllergies } from "@/lib/repositories/guest-allergies";
import { listGuestDietaryRestrictions } from "@/lib/repositories/guest-dietary";
import { listPendingAllergyMomentMigrations } from "@/lib/repositories/guest-allergies";
import { ALLERGY_UNCONFIRMED_SOURCE } from "@/lib/allergies/status";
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
  const timelineIds = new Set(listTimelineForGuest(guestId).map((t) => t.id));
  const allergyIds = new Set(
    listGuestAllergies(guestId, {
      includeDeleted: false,
      includeUnlinkReview: true,
    }).map((a) => a.id),
  );
  const dietaryIds = new Set(
    listGuestDietaryRestrictions(guestId).map((d) => d.id),
  );
  const migrationMomentIds = new Set(
    listPendingAllergyMomentMigrations(guestId).map((p) => p.momentId),
  );
  const SYNTHETIC = new Set([
    "reservation-note",
    "handoff-note",
    "timeline-note",
    "prep-collapse",
    "safety-mirror",
    PEER_SAFETY_CONTENT_SOURCE,
    PEER_SAFETY_CONFIRM_SOURCE,
    ALLERGY_UNCONFIRMED_SOURCE,
  ]);
  const isValidSource = (sourceMomentId: string) =>
    momentIds.has(sourceMomentId) ||
    timelineIds.has(sourceMomentId) ||
    allergyIds.has(sourceMomentId) ||
    dietaryIds.has(sourceMomentId) ||
    migrationMomentIds.has(sourceMomentId) ||
    SYNTHETIC.has(sourceMomentId);

  const validDrafts = drafts.filter((d) => isValidSource(d.sourceMomentId));
  if (validDrafts.length === 0) {
    const existing = listPrepChecklistForReservation(reservationId);
    for (const row of existing) {
      if (!row.checkedAt) {
        getDb()
          .delete(prepChecklistItems)
          .where(eq(prepChecklistItems.id, row.id))
          .run();
      }
    }
    return;
  }

  const existing = listPrepChecklistForReservation(reservationId);
  for (const row of existing) {
    if (row.label.startsWith("ほか ") && row.sourceMomentId === "prep-collapse") {
      getDb()
        .delete(prepChecklistItems)
        .where(eq(prepChecklistItems.id, row.id))
        .run();
    }
  }

  let existingAfter = listPrepChecklistForReservation(reservationId);
  const now = nowIso();

  const validKeys = new Set(
    validDrafts.map((d) => {
      const storedLabel = d.collapseChild ? `※ ${d.label}` : d.label;
      return `${d.sourceMomentId}::${storedLabel}`;
    }),
  );
  const KEEP_CAP = 40;
  const cappedCount = () =>
    existingAfter.filter((r) => !isUncappedPrepLabel(r.label)).length;
  if (cappedCount() > KEEP_CAP) {
    for (const row of [...existingAfter].sort((a, b) => b.sortOrder - a.sortOrder)) {
      if (cappedCount() <= KEEP_CAP) break;
      if (!row.checkedAt && !isUncappedPrepLabel(row.label)) {
        getDb()
          .delete(prepChecklistItems)
          .where(eq(prepChecklistItems.id, row.id))
          .run();
        existingAfter = existingAfter.filter((e) => e.id !== row.id);
      }
    }
  }
  for (const row of existingAfter) {
    const key = `${row.sourceMomentId}::${row.label}`;
    if (!row.checkedAt && !validKeys.has(key)) {
      getDb()
        .delete(prepChecklistItems)
        .where(eq(prepChecklistItems.id, row.id))
        .run();
    }
  }

  const existingSynced = listPrepChecklistForReservation(reservationId);
  const bySourceAfter = new Map(
    existingSynced.map((e) => [`${e.sourceMomentId}::${e.label}`, e]),
  );

  for (const d of validDrafts) {
    const storedLabel = d.collapseChild ? `※ ${d.label}` : d.label;
    if (d.collapseChild) {
      const parentChecked = bySourceAfter.get(`${d.sourceMomentId}::${d.label}`);
      if (parentChecked?.checkedAt) continue;
    }
    const prev = bySourceAfter.get(`${d.sourceMomentId}::${storedLabel}`);
    if (!prev) {
      getDb()
        .insert(prepChecklistItems)
        .values({
          id: newId(),
          reservationId,
          guestId,
          label: d.collapseChild ? `※ ${d.label}` : d.label,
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
    if (!prev.checkedAt && prev.label !== storedLabel) {
      getDb()
        .update(prepChecklistItems)
        .set({
          label: d.collapseChild ? `※ ${d.label}` : d.label,
          sourceExcerpt: d.sourceExcerpt,
          sortOrder: d.sortOrder,
        })
        .where(eq(prepChecklistItems.id, prev.id))
        .run();
    }
  }

  const orderMap = new Map(
    validDrafts.map((d) => {
      const lbl = d.collapseChild ? `※ ${d.label}` : d.label;
      return [`${d.sourceMomentId}::${lbl}`, d.sortOrder] as const;
    }),
  );
  for (const row of listPrepChecklistForReservation(reservationId)) {
    const want = orderMap.get(`${row.sourceMomentId}::${row.label}`);
    if (want != null && row.sortOrder !== want) {
      getDb()
        .update(prepChecklistItems)
        .set({ sortOrder: want })
        .where(eq(prepChecklistItems.id, row.id))
        .run();
    }
  }

  const rowsFinal = listPrepChecklistForReservation(reservationId);
  const sortedFinal = [...rowsFinal].sort(
    (a, b) =>
      prepSafetyRank(a.label) - prepSafetyRank(b.label) ||
      a.sortOrder - b.sortOrder ||
      a.id.localeCompare(b.id),
  );
  sortedFinal.forEach((row, idx) => {
    if (row.sortOrder !== idx) {
      getDb()
        .update(prepChecklistItems)
        .set({ sortOrder: idx })
        .where(eq(prepChecklistItems.id, row.id))
        .run();
    }
  });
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