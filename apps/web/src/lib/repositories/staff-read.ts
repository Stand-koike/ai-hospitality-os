import { and, eq } from "drizzle-orm";
import {
  staffProfiles,
  staffReadMarks,
  type ReadItemKind,
} from "@/db/schema";
import { getDb } from "@/db/client";
import { nowIso } from "@/lib/time";

export type StaffProfile = typeof staffProfiles.$inferSelect;

import { normalizeStaffDisplayName } from "@/lib/auth/staff-name-normalize";

export function normalizeStaffName(staffName: string): string {
  const n = normalizeStaffDisplayName(staffName);
  if (!n) throw new Error("staff name required");
  return n;
}

export function getStaffProfile(staffName: string): StaffProfile | null {
  const name = normalizeStaffName(staffName);
  return (
    getDb()
      .select()
      .from(staffProfiles)
      .where(eq(staffProfiles.staffName, name))
      .get() ?? null
  );
}

/** First login: everything older than this is treated as already read. */
export function ensureStaffProfileOnLogin(staffName: string): StaffProfile {
  const name = normalizeStaffName(staffName);
  const existing = getStaffProfile(name);
  if (existing) return existing;
  const now = nowIso();
  const row: StaffProfile = {
    staffName: name,
    firstLoginAt: now,
    updatedAt: now,
  };
  getDb().insert(staffProfiles).values(row).run();
  return row;
}

export function firstLoginAtForStaff(staffName: string): string {
  const profile = getStaffProfile(staffName);
  return profile?.firstLoginAt ?? nowIso();
}

export function isMarkedRead(
  staffName: string,
  kind: ReadItemKind,
  itemId: string,
): boolean {
  const name = normalizeStaffName(staffName);
  const row = getDb()
    .select()
    .from(staffReadMarks)
    .where(
      and(
        eq(staffReadMarks.staffName, name),
        eq(staffReadMarks.itemKind, kind),
        eq(staffReadMarks.itemId, itemId),
      ),
    )
    .get();
  return !!row;
}

export function markItemRead(
  staffName: string,
  kind: ReadItemKind,
  itemId: string,
): void {
  const name = normalizeStaffName(staffName);
  const readAt = nowIso();
  ensureStaffProfileOnLogin(name);
  getDb()
    .insert(staffReadMarks)
    .values({ staffName: name, itemKind: kind, itemId, readAt })
    .onConflictDoNothing()
    .run();
  getDb()
    .update(staffProfiles)
    .set({ updatedAt: readAt })
    .where(eq(staffProfiles.staffName, name))
    .run();
}

export function isContentUnread(input: {
  staffName: string;
  createdBy: string | null;
  recordedAt: string;
  kind: ReadItemKind;
  itemId: string;
}): boolean {
  const me = normalizeStaffName(input.staffName);
  const author = input.createdBy?.trim() || "スタッフ";
  if (author === me) return false;
  const firstLogin = firstLoginAtForStaff(me);
  if (input.recordedAt <= firstLogin) return false;
  return !isMarkedRead(me, input.kind, input.itemId);
}