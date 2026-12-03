import { and, eq, isNull } from "drizzle-orm";
import {
  guestAllergies,
  guestAllergyAudit,
  guestAllergyMomentMigration,
  guestAllergyNone,
  type AllergyMigrationStatus,
  type AllergySeverity,
  type AllergySource,
} from "@/db/schema";
import { getDb, withTransaction } from "@/db/client";
import { newId } from "@/lib/ids";
import { nowIso } from "@/lib/time";
import { listMomentsForGuest } from "@/lib/repositories/moments";
import { listReservations } from "@/lib/repositories/reservations";
import { syncPrepChecklistRows } from "@/lib/repositories/prep-checklist";
import type { AllergenCode } from "@/lib/allergies/catalog";
import { momentNeedsAllergyMigration } from "@/lib/allergies/legacy-migration";
import { legacyMomentCoveredByStructuredAllergies } from "@/lib/allergies/migration-dedupe";
import { isStaffAdmin } from "@/lib/auth/staff-admin";

export type GuestAllergyRow = typeof guestAllergies.$inferSelect;

function audit(
  guestId: string,
  action: string,
  actor: string,
  allergyId?: string | null,
  detail?: Record<string, unknown>,
) {
  getDb()
    .insert(guestAllergyAudit)
    .values({
      id: newId(),
      guestId,
      allergyId: allergyId ?? null,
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

export function listGuestAllergies(
  guestId: string,
  opts?: { includeDeleted?: boolean; includeUnlinkReview?: boolean },
): GuestAllergyRow[] {
  const db = getDb();
  const rows = db
    .select()
    .from(guestAllergies)
    .where(eq(guestAllergies.guestId, guestId))
    .all();
  return rows.filter((r) => {
    if (!opts?.includeDeleted && r.deletedAt) return false;
    if (!opts?.includeUnlinkReview && r.unlinkReview === 1) return false;
    return true;
  });
}

export function hasConfirmedNoAllergies(guestId: string): boolean {
  const db = getDb();
  const row = db
    .select()
    .from(guestAllergyNone)
    .where(eq(guestAllergyNone.guestId, guestId))
    .get();
  return Boolean(row && !row.deletedAt);
}

export function setConfirmedNoAllergies(guestId: string, actor: string) {
  if (listGuestAllergies(guestId).length > 0) {
    throw new Error("allergy_entries_exist");
  }
  const db = getDb();
  const at = nowIso();
  withTransaction(() => {
    db.delete(guestAllergyNone).where(eq(guestAllergyNone.guestId, guestId)).run();
    db
      .insert(guestAllergyNone)
      .values({ guestId, recordedBy: actor, recordedAt: at, deletedAt: null })
      .run();
    audit(guestId, "none_confirmed", actor);
  });
  syncPrepForGuest(guestId);
}

export function clearConfirmedNoAllergies(guestId: string, actor: string) {
  getDb()
    .update(guestAllergyNone)
    .set({ deletedAt: nowIso() })
    .where(and(eq(guestAllergyNone.guestId, guestId), isNull(guestAllergyNone.deletedAt)))
    .run();
  audit(guestId, "none_cleared", actor);
}

export type AddAllergyInput = {
  guestId: string;
  allergenCode?: AllergenCode | null;
  otherText?: string | null;
  severity: AllergySeverity;
  subjectWho?: string | null;
  recordedBy: string;
  source: AllergySource;
  sourceMomentId?: string | null;
};

export function addGuestAllergy(input: AddAllergyInput): GuestAllergyRow {
  if (hasConfirmedNoAllergies(input.guestId)) {
    clearConfirmedNoAllergies(input.guestId, input.recordedBy);
  }
  const code = input.allergenCode ?? (input.otherText ? "other" : null);
  if (!code && !input.otherText?.trim()) throw new Error("invalid_allergen");
  const row: GuestAllergyRow = {
    id: newId(),
    guestId: input.guestId,
    allergenCode: code === "other" ? "other" : code,
    otherText: input.otherText?.trim() || null,
    severity: input.severity,
    subjectWho: input.subjectWho?.trim() || null,
    recordedBy: input.recordedBy,
    recordedAt: nowIso(),
    source: input.source,
    sourceMomentId: input.sourceMomentId ?? null,
    unlinkReview: 0,
    deletedAt: null,
  };
  getDb().insert(guestAllergies).values(row).run();
  audit(input.guestId, "add", input.recordedBy, row.id, {
    code: row.allergenCode,
    severity: row.severity,
  });
  if (input.sourceMomentId) {
    markMomentMigrated(input.sourceMomentId, row.id, input.recordedBy);
  }
  syncPrepForGuest(input.guestId);
  return row;
}

export function softDeleteGuestAllergy(
  allergyId: string,
  actor: string,
): void {
  const db = getDb();
  const row = db
    .select()
    .from(guestAllergies)
    .where(eq(guestAllergies.id, allergyId))
    .get();
  if (!row || row.deletedAt) throw new Error("not_found");
  if (row.severity === "life" && !isStaffAdmin(actor)) {
    throw new Error("admin_required");
  }
  db
    .update(guestAllergies)
    .set({ deletedAt: nowIso() })
    .where(eq(guestAllergies.id, allergyId))
    .run();
  audit(row.guestId, "remove", actor, allergyId);
  syncPrepForGuest(row.guestId);
}

export function restoreGuestAllergy(allergyId: string, actor: string) {
  const db = getDb();
  const row = db
    .select()
    .from(guestAllergies)
    .where(eq(guestAllergies.id, allergyId))
    .get();
  if (!row) throw new Error("not_found");
  db
    .update(guestAllergies)
    .set({ deletedAt: null })
    .where(eq(guestAllergies.id, allergyId))
    .run();
  audit(row.guestId, "restore", actor, allergyId);
  syncPrepForGuest(row.guestId);
}

export function setAllergyUnlinkReview(allergyId: string, on: boolean) {
  getDb()
    .update(guestAllergies)
    .set({ unlinkReview: on ? 1 : 0 })
    .where(eq(guestAllergies.id, allergyId))
    .run();
}

export function listUnlinkReviewAllergies(guestId: string) {
  return listGuestAllergies(guestId, { includeUnlinkReview: true }).filter(
    (r) => r.unlinkReview === 1,
  );
}

export function listPendingAllergyMomentMigrations(guestId: string) {
  const allergies = listGuestAllergies(guestId);
  const moments = listMomentsForGuest(guestId).filter(
    (m) => m.unlinkReview === 0 && momentNeedsAllergyMigration(m),
  );
  const db = getDb();
  const out: Array<{
    momentId: string;
    summary: string;
    subjectWho: string | null;
    createdBy: string | null;
    occurredAt: string;
  }> = [];
  for (const m of moments) {
    const mig = db
      .select()
      .from(guestAllergyMomentMigration)
      .where(eq(guestAllergyMomentMigration.momentId, m.id))
      .get();
    if (mig && mig.status !== "pending") continue;
    if (
      legacyMomentCoveredByStructuredAllergies(
        allergies,
        m.summary,
        m.subjectWho,
      )
    ) {
      continue;
    }
    out.push({
      momentId: m.id,
      summary: m.summary,
      subjectWho: m.subjectWho,
      createdBy: m.createdBy,
      occurredAt: m.occurredAt,
    });
  }
  return out;
}

export function countPendingAllergyMomentMigrations(guestId: string | null | undefined) {
  if (!guestId) return 0;
  return listPendingAllergyMomentMigrations(guestId).length;
}

export function dismissAllergyMomentMigration(momentId: string, actor: string) {
  const at = nowIso();
  getDb()
    .insert(guestAllergyMomentMigration)
    .values({
      momentId,
      status: "dismissed",
      migratedAllergyId: null,
      decidedBy: actor,
      decidedAt: at,
    })
    .onConflictDoUpdate({
      target: guestAllergyMomentMigration.momentId,
      set: { status: "dismissed", decidedBy: actor, decidedAt: at },
    })
    .run();
}

function markMomentMigrated(
  momentId: string,
  allergyId: string,
  actor: string,
) {
  const at = nowIso();
  getDb()
    .insert(guestAllergyMomentMigration)
    .values({
      momentId,
      status: "migrated",
      migratedAllergyId: allergyId,
      decidedBy: actor,
      decidedAt: at,
    })
    .onConflictDoUpdate({
      target: guestAllergyMomentMigration.momentId,
      set: {
        status: "migrated",
        migratedAllergyId: allergyId,
        decidedBy: actor,
        decidedAt: at,
      },
    })
    .run();
}

export function peerHasStructuredSafety(guestId: string): boolean {
  return listGuestAllergies(guestId).some((r) => r.severity === "life" || r.severity === "symptoms");
}