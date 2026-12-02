import { eq, desc } from "drizzle-orm";
import { getDb } from "@/db/client";
import { reservationParty } from "@/db/schema";
import { newId } from "@/lib/ids";
import { nowIso } from "@/lib/time";

export type PartyInput = {
  adultsCount: number;
  childrenCount: number;
  relationshipLabel?: string | null;
  memberNames?: string | null;
};

export function getPartyByReservationId(reservationId: string) {
  const db = getDb();
  return db
    .select()
    .from(reservationParty)
    .where(eq(reservationParty.reservationId, reservationId))
    .get();
}

export function upsertParty(
  reservationId: string,
  guestId: string,
  input: PartyInput,
) {
  const db = getDb();
  const ts = nowIso();
  const existing = getPartyByReservationId(reservationId);
  const row = {
    adultsCount: Math.max(0, input.adultsCount),
    childrenCount: Math.max(0, input.childrenCount),
    relationshipLabel: input.relationshipLabel?.trim() || null,
    memberNames: input.memberNames?.trim() || null,
    updatedAt: ts,
  };
  if (existing) {
    db.update(reservationParty)
      .set(row)
      .where(eq(reservationParty.id, existing.id))
      .run();
    return { ...existing, ...row };
  }
  const created = {
    id: newId(),
    reservationId,
    guestId,
    ...row,
    recordedAt: ts,
  };
  db.insert(reservationParty).values(created).run();
  return created;
}

export function listPastPartiesForGuest(
  guestId: string,
  excludeReservationId?: string,
) {
  const db = getDb();
  const rows = db
    .select()
    .from(reservationParty)
    .where(eq(reservationParty.guestId, guestId))
    .orderBy(desc(reservationParty.recordedAt))
    .all();
  if (!excludeReservationId) return rows;
  return rows.filter((r) => r.reservationId !== excludeReservationId);
}