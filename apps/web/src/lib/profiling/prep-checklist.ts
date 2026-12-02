import { isReturningGuest } from "@/lib/guests/repeat";
import {
  ensurePrepChecklistRows,
  listPrepChecklistForReservation,
  type PrepChecklistRow,
} from "@/lib/repositories/prep-checklist";

export type PrepChecklistView = PrepChecklistRow;

export function buildPrepChecklistForReservation(
  guestId: string,
  reservationId: string,
): PrepChecklistView[] {
  if (!isReturningGuest(guestId)) return [];
  ensurePrepChecklistRows(guestId, reservationId);
  return listPrepChecklistForReservation(reservationId);
}

export function prepCompletionForReservation(reservationId: string): {
  done: number;
  total: number;
} {
  const rows = listPrepChecklistForReservation(reservationId);
  if (rows.length === 0) return { done: 0, total: 0 };
  const done = rows.filter((r) => r.checkedAt).length;
  return { done, total: rows.length };
}