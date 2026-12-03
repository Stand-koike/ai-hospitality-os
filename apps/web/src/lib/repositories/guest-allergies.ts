import { and, eq, isNull } from "drizzle-orm";
import {
  guestAllergies,
  guestAllergyAudit,
  guestAllergyMomentMigration,
  guestAllergyTimelineMigration,
  guestAllergyNone,
  type AllergyMigrationStatus,
  type AllergySeverity,
  type AllergySource,
} from "@/db/schema";
import { getDb, withTransaction } from "@/db/client";
import { newId } from "@/lib/ids";
import { nowIso } from "@/lib/time";
import { listMomentsForGuest } from "@/lib/repositories/moments";
import { createTimelineEntry } from "@/lib/repositories/timeline";
import { guestMoments, timelineEntries } from "@/db/schema";
import { listReservations } from "@/lib/repositories/reservations";
import { syncPrepChecklistRows } from "@/lib/repositories/prep-checklist";
import type { AllergenCode } from "@/lib/allergies/catalog";
import {
  momentNeedsAllergyMigration,
  timelineBodyNeedsAllergyMigration,
} from "@/lib/allergies/legacy-migration";
import { listTimelineForGuest } from "@/lib/repositories/timeline";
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
  linkedReservationId?: string | null;
};

function allergyDuplicateKey(
  allergenCode: string | null,
  otherText: string | null,
  subjectWho: string | null,
): string {
  const who = subjectWho?.trim() || "本人";
  const code = allergenCode ?? "other";
  const other = code === "other" ? (otherText?.trim().toLowerCase() ?? "") : "";
  return `${code}\0${who}\0${other}`;
}

export function addGuestAllergy(input: AddAllergyInput): GuestAllergyRow {
  if (hasConfirmedNoAllergies(input.guestId)) {
    clearConfirmedNoAllergies(input.guestId, input.recordedBy);
  }
  const code = input.allergenCode ?? (input.otherText ? "other" : null);
  if (!code && !input.otherText?.trim()) throw new Error("invalid_allergen");
  const who = input.subjectWho?.trim() || "本人";
  const dupKey = allergyDuplicateKey(
    code,
    input.otherText?.trim() || null,
    who,
  );
  const existing = listGuestAllergies(input.guestId).find(
    (r) =>
      allergyDuplicateKey(r.allergenCode, r.otherText, r.subjectWho) === dupKey,
  );
  if (existing) throw new Error("duplicate_allergy");
  const row: GuestAllergyRow = {
    id: newId(),
    guestId: input.guestId,
    allergenCode: code === "other" ? "other" : code,
    otherText: input.otherText?.trim() || null,
    severity: input.severity,
    subjectWho: who,
    recordedBy: input.recordedBy,
    recordedAt: nowIso(),
    source: input.source,
    sourceMomentId: input.sourceMomentId ?? null,
    linkedReservationId: input.linkedReservationId ?? null,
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
  opts?: { guestId?: string },
): void {
  const db = getDb();
  const row = db
    .select()
    .from(guestAllergies)
    .where(eq(guestAllergies.id, allergyId))
    .get();
  if (!row || row.deletedAt) throw new Error("not_found");
  if (opts?.guestId && row.guestId !== opts.guestId) {
    throw new Error("guest_mismatch");
  }
  if (!isStaffAdmin(actor)) {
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

export function restoreGuestAllergy(
  allergyId: string,
  actor: string,
  opts?: { guestId?: string },
) {
  const db = getDb();
  const row = db
    .select()
    .from(guestAllergies)
    .where(eq(guestAllergies.id, allergyId))
    .get();
  if (!row) throw new Error("not_found");
  if (opts?.guestId && row.guestId !== opts.guestId) {
    throw new Error("guest_mismatch");
  }
  if (!row.deletedAt) return row;
  if (hasConfirmedNoAllergies(row.guestId)) {
    throw new Error("none_confirmed_conflict");
  }
  const dup = listGuestAllergies(row.guestId).find(
    (r) =>
      r.id !== row.id &&
      allergyDuplicateKey(r.allergenCode, r.otherText, r.subjectWho) ===
        allergyDuplicateKey(row.allergenCode, row.otherText, row.subjectWho),
  );
  if (dup) throw new Error("duplicate_allergy");
  db
    .update(guestAllergies)
    .set({ deletedAt: null })
    .where(eq(guestAllergies.id, allergyId))
    .run();
  audit(row.guestId, "restore", actor, allergyId);
  syncPrepForGuest(row.guestId);
  return row;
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

export type PendingAllergyMigrationRow = {
  recordId: string;
  kind: "moment" | "timeline";
  momentId: string;
  summary: string;
  subjectWho: string | null;
  createdBy: string | null;
  occurredAt: string;
};

export function listPendingAllergyMigrations(
  guestId: string,
): PendingAllergyMigrationRow[] {
  const allergies = listGuestAllergies(guestId);
  const db = getDb();
  const out: PendingAllergyMigrationRow[] = [];

  const moments = listMomentsForGuest(guestId).filter(
    (m) => m.unlinkReview === 0 && momentNeedsAllergyMigration(m),
  );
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
      recordId: m.id,
      kind: "moment",
      momentId: m.id,
      summary: m.summary,
      subjectWho: m.subjectWho,
      createdBy: m.createdBy,
      occurredAt: m.occurredAt,
    });
  }

  for (const t of listTimelineForGuest(guestId)) {
    if (t.unlinkReview === 1 || t.visibility === "hidden") continue;
    const body = t.body.trim();
    if (body.startsWith("→チェック欄へ移しました")) continue;
    if (!timelineBodyNeedsAllergyMigration(body)) continue;
    const mig = db
      .select()
      .from(guestAllergyTimelineMigration)
      .where(eq(guestAllergyTimelineMigration.timelineEntryId, t.id))
      .get();
    if (mig && mig.status !== "pending") continue;
    if (
      legacyMomentCoveredByStructuredAllergies(allergies, body, null)
    ) {
      continue;
    }
    out.push({
      recordId: t.id,
      kind: "timeline",
      momentId: t.id,
      summary: body,
      subjectWho: null,
      createdBy: t.createdBy,
      occurredAt: t.occurredAt,
    });
  }

  return out;
}

/** @deprecated use listPendingAllergyMigrations */
export function listPendingAllergyMomentMigrations(guestId: string) {
  return listPendingAllergyMigrations(guestId);
}

export function pendingAllergyMigrationRecordIds(guestId: string): Set<string> {
  return new Set(
    listPendingAllergyMigrations(guestId).map((p) => p.recordId),
  );
}

export function countPendingAllergyMomentMigrations(
  guestId: string | null | undefined,
) {
  if (!guestId) return 0;
  return listPendingAllergyMigrations(guestId).length;
}

export function migratedAllergyMomentIds(guestId: string): Set<string> {
  const db = getDb();
  const out = new Set<string>();
  for (const m of listMomentsForGuest(guestId)) {
    const mig = db
      .select()
      .from(guestAllergyMomentMigration)
      .where(eq(guestAllergyMomentMigration.momentId, m.id))
      .get();
    if (mig?.status === "migrated") out.add(m.id);
  }
  return out;
}

export function reopenAllergyMomentMigration(momentId: string) {
  getDb()
    .delete(guestAllergyMomentMigration)
    .where(eq(guestAllergyMomentMigration.momentId, momentId))
    .run();
}

export function reopenAllergyTimelineMigration(timelineEntryId: string) {
  getDb()
    .delete(guestAllergyTimelineMigration)
    .where(eq(guestAllergyTimelineMigration.timelineEntryId, timelineEntryId))
    .run();
}

export function reopenAllergyRecordMigration(recordId: string, kind: "moment" | "timeline") {
  if (kind === "timeline") reopenAllergyTimelineMigration(recordId);
  else reopenAllergyMomentMigration(recordId);
}

export function dismissAllergyMomentMigration(
  momentId: string,
  actor: string,
  opts?: { guestId?: string },
) {
  const at = nowIso();
  const db = getDb();
  const moment = db
    .select()
    .from(guestMoments)
    .where(eq(guestMoments.id, momentId))
    .get();
  if (!moment) throw new Error("not_found");
  if (opts?.guestId && moment.guestId !== opts.guestId) {
    throw new Error("guest_mismatch");
  }
  db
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
  if (moment) {
    audit(moment.guestId, "migration_dismiss", actor, null, {
      recordId: momentId,
      kind: "moment",
    });
  }
}

export function dismissAllergyTimelineMigration(
  timelineEntryId: string,
  actor: string,
  opts?: { guestId?: string },
) {
  const at = nowIso();
  const db = getDb();
  const entry = db
    .select()
    .from(timelineEntries)
    .where(eq(timelineEntries.id, timelineEntryId))
    .get();
  if (!entry) throw new Error("not_found");
  if (opts?.guestId && entry.guestId !== opts.guestId) {
    throw new Error("guest_mismatch");
  }
  db
    .insert(guestAllergyTimelineMigration)
    .values({
      timelineEntryId,
      status: "dismissed",
      migratedAllergyId: null,
      decidedBy: actor,
      decidedAt: at,
    })
    .onConflictDoUpdate({
      target: guestAllergyTimelineMigration.timelineEntryId,
      set: { status: "dismissed", decidedBy: actor, decidedAt: at },
    })
    .run();
  if (entry) {
    audit(entry.guestId, "migration_dismiss", actor, null, {
      recordId: timelineEntryId,
      kind: "timeline",
    });
  }
}

export function dismissAllergyRecordMigration(
  recordId: string,
  kind: "moment" | "timeline",
  actor: string,
  opts?: { guestId?: string },
) {
  if (kind === "timeline") {
    dismissAllergyTimelineMigration(recordId, actor, opts);
  } else dismissAllergyMomentMigration(recordId, actor, opts);
}

function markMomentMigrated(
  momentId: string,
  allergyId: string,
  actor: string,
) {
  const at = nowIso();
  const db = getDb();
  const moment = db
    .select()
    .from(guestMoments)
    .where(eq(guestMoments.id, momentId))
    .get();
  db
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
  if (moment) {
    createTimelineEntry({
      guestId: moment.guestId,
      body: `→チェック欄へ移しました（${moment.summary.trim().slice(0, 96)}）`,
      createdBy: actor,
    });
  }
}

export function peerHasStructuredSafety(guestId: string): boolean {
  return listGuestAllergies(guestId).some((r) => r.severity === "life" || r.severity === "symptoms");
}