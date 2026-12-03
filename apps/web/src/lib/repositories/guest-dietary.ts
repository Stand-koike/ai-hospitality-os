import { eq } from "drizzle-orm";
import { guestDietaryAudit, guestDietaryRestrictions, type DietarySource } from "@/db/schema";
import { getDb } from "@/db/client";
import { newId } from "@/lib/ids";
import { nowIso } from "@/lib/time";
import { listReservations } from "@/lib/repositories/reservations";
import { syncPrepChecklistRows } from "@/lib/repositories/prep-checklist";
import type { DietaryCode } from "@/lib/dietary/catalog";
import { listDietaryDefs } from "@/lib/dietary/catalog";

export type GuestDietaryRow = typeof guestDietaryRestrictions.$inferSelect;

const ALLOWED_DIETARY = new Set(listDietaryDefs().map((d) => d.code));

function dietaryAudit(
  guestId: string,
  action: string,
  actor: string,
  restrictionId?: string | null,
  detail?: Record<string, unknown>,
) {
  getDb()
    .insert(guestDietaryAudit)
    .values({
      id: newId(),
      guestId,
      restrictionId: restrictionId ?? null,
      action,
      actor,
      at: nowIso(),
      detailJson: detail ? JSON.stringify(detail) : null,
    })
    .run();
}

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
  if (!ALLOWED_DIETARY.has(input.restrictionCode)) {
    throw new Error("invalid_restriction");
  }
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
  dietaryAudit(input.guestId, "add", input.recordedBy, row.id, {
    code: row.restrictionCode,
  });
  syncPrepForGuest(input.guestId);
  return row;
}

export function softDeleteGuestDietary(
  id: string,
  actor: string,
  opts?: { guestId?: string },
) {
  const row = getDb()
    .select()
    .from(guestDietaryRestrictions)
    .where(eq(guestDietaryRestrictions.id, id))
    .get();
  if (!row || row.deletedAt) throw new Error("not_found");
  if (opts?.guestId && row.guestId !== opts.guestId) {
    throw new Error("guest_mismatch");
  }
  getDb()
    .update(guestDietaryRestrictions)
    .set({ deletedAt: nowIso() })
    .where(eq(guestDietaryRestrictions.id, id))
    .run();
  dietaryAudit(row.guestId, "remove", actor, id);
  syncPrepForGuest(row.guestId);
}