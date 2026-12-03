import { eq, isNull } from "drizzle-orm";
import { guestDietaryRestrictions, type DietarySource } from "@/db/schema";
import { getDb } from "@/db/client";
import { newId } from "@/lib/ids";
import { nowIso } from "@/lib/time";
import { listReservations } from "@/lib/repositories/reservations";
import { syncPrepChecklistRows } from "@/lib/repositories/prep-checklist";
import type { DietaryCode } from "@/lib/dietary/catalog";

export type GuestDietaryRow = typeof guestDietaryRestrictions.$inferSelect;

function syncPrepForGuest(guestId: string) {
  for (const r of listReservations().filter(
    (res) => res.guestId === guestId && res.guestResolutionStatus === "linked",
  )) {
    syncPrepChecklistRows(guestId, r.id);
  }
}

export function listGuestDietaryRestrictions(
  guestId: string,
  opts?: { includeDeleted?: boolean },
): GuestDietaryRow[] {
  const rows = getDb()
    .select()
    .from(guestDietaryRestrictions)
    .where(eq(guestDietaryRestrictions.guestId, guestId))
    .all();
  if (opts?.includeDeleted) return rows;
  return rows.filter((r) => !r.deletedAt);
}

export function addGuestDietaryRestriction(input: {
  guestId: string;
  restrictionCode: DietaryCode;
  subjectWho?: string | null;
  recordedBy: string;
  source: DietarySource;
}): GuestDietaryRow {
  const existing = listGuestDietaryRestrictions(input.guestId).find(
    (r) =>
      r.restrictionCode === input.restrictionCode &&
      (r.subjectWho ?? "本人") === (input.subjectWho?.trim() || "本人"),
  );
  if (existing) return existing;

  const row: GuestDietaryRow = {
    id: newId(),
    guestId: input.guestId,
    restrictionCode: input.restrictionCode,
    subjectWho: input.subjectWho?.trim() || "本人",
    recordedBy: input.recordedBy,
    recordedAt: nowIso(),
    source: input.source,
    deletedAt: null,
  };
  getDb().insert(guestDietaryRestrictions).values(row).run();
  syncPrepForGuest(input.guestId);
  return row;
}

export function softDeleteGuestDietary(id: string) {
  getDb()
    .update(guestDietaryRestrictions)
    .set({ deletedAt: nowIso() })
    .where(eq(guestDietaryRestrictions.id, id))
    .run();
  const row = getDb()
    .select()
    .from(guestDietaryRestrictions)
    .where(eq(guestDietaryRestrictions.id, id))
    .get();
  if (row) syncPrepForGuest(row.guestId);
}