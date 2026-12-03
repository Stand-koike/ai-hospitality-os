import { eq } from "drizzle-orm";
import { getDb } from "@/db/client";
import { stays, type StayStatus } from "@/db/schema";
import { newId } from "@/lib/ids";
import { nowIso } from "@/lib/time";

export type NewStayInput = {
  guestId: string;
  reservationId: string;
  checkInDate: string;
  checkOutDate: string;
  status?: StayStatus;
  purpose?: string | null;
};

export function createStay(input: NewStayInput) {
  const db = getDb();
  const ts = nowIso();
  const row = {
    id: newId(),
    guestId: input.guestId,
    reservationId: input.reservationId,
    checkInDate: input.checkInDate,
    checkOutDate: input.checkOutDate,
    status: input.status ?? "planned",
    purpose: input.purpose ?? null,
    createdAt: ts,
    updatedAt: ts,
  };
  db.insert(stays).values(row).run();
  return row;
}

export function updateStayPurpose(stayId: string, purpose: string | null) {
  const db = getDb();
  db.update(stays)
    .set({ purpose, updatedAt: nowIso() })
    .where(eq(stays.id, stayId))
    .run();
  return getStayById(stayId);
}

export function getStayById(stayId: string) {
  const db = getDb();
  return db.select().from(stays).where(eq(stays.id, stayId)).get();
}

export function listStaysForGuest(guestId: string) {
  const db = getDb();
  return db.select().from(stays).where(eq(stays.guestId, guestId)).all();
}

export function getStayByReservationId(reservationId: string) {
  const db = getDb();
  return db
    .select()
    .from(stays)
    .where(eq(stays.reservationId, reservationId))
    .get();
}

export function upsertStayPurpose(input: {
  guestId: string;
  reservationId: string;
  checkInDate: string;
  checkOutDate: string;
  purpose: string | null;
}) {
  const existing = getStayByReservationId(input.reservationId);
  const stay =
    existing ??
    createStay({
      guestId: input.guestId,
      reservationId: input.reservationId,
      checkInDate: input.checkInDate,
      checkOutDate: input.checkOutDate,
      status: "planned",
      purpose: input.purpose,
    });
  if (existing) {
    return updateStayPurpose(stay.id, input.purpose);
  }
  return stay;
}
