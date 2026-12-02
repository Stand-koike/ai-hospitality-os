import { and, desc, eq, gt, inArray, isNull } from "drizzle-orm";
import { handoffNotes, type HandoffPriority } from "@/db/schema";
import { getDb } from "@/db/client";
import { newId } from "@/lib/ids";
import { nowIso } from "@/lib/time";

const MAX_BODY = 2000;

export type HandoffNote = typeof handoffNotes.$inferSelect;

export function createHandoffNote(input: {
  guestId: string;
  reservationId?: string | null;
  body: string;
  priority: HandoffPriority;
  createdBy: string;
}) {
  const body = input.body.trim();
  if (!body || body.length > MAX_BODY) {
    throw new Error("invalid body");
  }
  const row = {
    id: newId(),
    guestId: input.guestId,
    reservationId: input.reservationId ?? null,
    body,
    priority: input.priority,
    createdBy: input.createdBy,
    recordedAt: nowIso(),
    acknowledgedAt: null,
    acknowledgedBy: null,
  };
  getDb().insert(handoffNotes).values(row).run();
  return row;
}

export function listHandoffForGuest(guestId: string): HandoffNote[] {
  return getDb()
    .select()
    .from(handoffNotes)
    .where(eq(handoffNotes.guestId, guestId))
    .orderBy(desc(handoffNotes.recordedAt))
    .all();
}

export function listPendingActionRequired(): HandoffNote[] {
  return getDb()
    .select()
    .from(handoffNotes)
    .where(
      and(
        eq(handoffNotes.priority, "action_required"),
        isNull(handoffNotes.acknowledgedAt),
      ),
    )
    .orderBy(desc(handoffNotes.recordedAt))
    .all();
}

export function acknowledgeHandoffNote(id: string, staffName: string) {
  const note = getDb()
    .select()
    .from(handoffNotes)
    .where(eq(handoffNotes.id, id))
    .get();
  if (!note) return null;
  if (note.acknowledgedAt) return note;
  const acknowledgedAt = nowIso();
  getDb()
    .update(handoffNotes)
    .set({ acknowledgedAt, acknowledgedBy: staffName })
    .where(eq(handoffNotes.id, id))
    .run();
  return { ...note, acknowledgedAt, acknowledgedBy: staffName };
}

export function listHandoffForGuestIds(
  guestIds: string[],
): Map<string, HandoffNote[]> {
  if (guestIds.length === 0) return new Map();
  const rows = getDb()
    .select()
    .from(handoffNotes)
    .where(inArray(handoffNotes.guestId, guestIds))
    .orderBy(desc(handoffNotes.recordedAt))
    .all();
  const map = new Map<string, HandoffNote[]>();
  for (const id of guestIds) map.set(id, []);
  for (const row of rows) {
    map.get(row.guestId)!.push(row);
  }
  return map;
}

export function listHandoffsByAuthorSince(
  staffName: string,
  sinceIso: string,
): HandoffNote[] {
  return getDb()
    .select()
    .from(handoffNotes)
    .where(
      and(
        eq(handoffNotes.createdBy, staffName),
        gt(handoffNotes.recordedAt, sinceIso),
      ),
    )
    .orderBy(desc(handoffNotes.recordedAt))
    .all();
}

export function countUnackedForGuestSince(
  guestId: string,
  sinceIso: string | null,
): number {
  const rows = listHandoffForGuest(guestId).filter(
    (n) =>
      n.priority === "action_required" &&
      !n.acknowledgedAt &&
      (!sinceIso || n.recordedAt > sinceIso),
  );
  return rows.length;
}