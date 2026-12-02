import { eq } from "drizzle-orm";
import { staffShiftState } from "@/db/schema";
import { getDb } from "@/db/client";
import { nowIso } from "@/lib/time";

export type StaffShiftState = typeof staffShiftState.$inferSelect;

function normalizeName(staffName: string): string {
  const n = staffName.trim();
  if (!n) throw new Error("staff name required");
  return n;
}

export function getStaffShiftState(staffName: string): StaffShiftState | null {
  const name = normalizeName(staffName);
  return (
    getDb()
      .select()
      .from(staffShiftState)
      .where(eq(staffShiftState.staffName, name))
      .get() ?? null
  );
}

/** Called on login to persist shift window alongside session cookie. */
export function ensureStaffShiftOnLogin(
  staffName: string,
  shiftStartedAt: string,
): StaffShiftState {
  const name = normalizeName(staffName);
  const existing = getStaffShiftState(name);
  const now = nowIso();
  if (existing) {
    return existing;
  }
  const row = {
    staffName: name,
    lastSeenAt: shiftStartedAt,
    currentShiftStartedAt: shiftStartedAt,
    lastShiftEndedAt: null,
    updatedAt: now,
  };
  getDb().insert(staffShiftState).values(row).run();
  return row;
}

export function startStaffShift(staffName: string): StaffShiftState {
  const name = normalizeName(staffName);
  const now = nowIso();
  const existing = getStaffShiftState(name);
  const row: StaffShiftState = {
    staffName: name,
    lastSeenAt: now,
    currentShiftStartedAt: now,
    lastShiftEndedAt: existing?.currentShiftStartedAt
      ? existing.currentShiftStartedAt
      : existing?.lastShiftEndedAt ?? null,
    updatedAt: now,
  };
  getDb()
    .insert(staffShiftState)
    .values(row)
    .onConflictDoUpdate({
      target: staffShiftState.staffName,
      set: {
        lastSeenAt: now,
        currentShiftStartedAt: now,
        lastShiftEndedAt: existing?.currentShiftStartedAt ?? null,
        updatedAt: now,
      },
    })
    .run();
  return row;
}

export function markStaffFeedRead(staffName: string): StaffShiftState {
  const name = normalizeName(staffName);
  const now = nowIso();
  const existing = getStaffShiftState(name);
  if (!existing) {
    return ensureStaffShiftOnLogin(name, now);
  }
  getDb()
    .update(staffShiftState)
    .set({ lastSeenAt: now, updatedAt: now })
    .where(eq(staffShiftState.staffName, name))
    .run();
  return { ...existing, lastSeenAt: now, updatedAt: now };
}

export function endStaffShift(staffName: string): StaffShiftState {
  const name = normalizeName(staffName);
  const now = nowIso();
  const existing = getStaffShiftState(name);
  const shiftStart = existing?.currentShiftStartedAt ?? now;
  const row: StaffShiftState = {
    staffName: name,
    lastSeenAt: now,
    currentShiftStartedAt: shiftStart,
    lastShiftEndedAt: now,
    updatedAt: now,
  };
  getDb()
    .insert(staffShiftState)
    .values(row)
    .onConflictDoUpdate({
      target: staffShiftState.staffName,
      set: {
        lastSeenAt: now,
        lastShiftEndedAt: now,
        updatedAt: now,
      },
    })
    .run();
  return row;
}

/** Shift window start (items before this are out of scope for シフト未読). */
export function resolveShiftStart(
  staffName: string,
  sessionShiftStartedAt?: string,
): string {
  const state = getStaffShiftState(staffName);
  const fromSession = sessionShiftStartedAt?.trim();
  if (state?.currentShiftStartedAt && fromSession) {
    return state.currentShiftStartedAt > fromSession
      ? state.currentShiftStartedAt
      : fromSession;
  }
  return (
    state?.currentShiftStartedAt ??
    fromSession ??
    new Date(0).toISOString()
  );
}

export function resolveLastSeenAt(staffName: string, shiftStart: string): string {
  const state = getStaffShiftState(staffName);
  return state?.lastSeenAt ?? shiftStart;
}