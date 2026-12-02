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

import { COLLAPSE_SOURCE } from "@/lib/profiling/prep-rules";

export type PrepCountableResult = { done: number; total: number };

export function prepCompletionForReservation(
  reservationId: string,
): PrepCountableResult {
  const rows = listPrepChecklistForReservation(reservationId).filter(
    (r) =>
      !(r.label.startsWith("ほか ") && r.sourceMomentId === COLLAPSE_SOURCE) &&
      !r.label.startsWith("※"),
  );
  if (rows.length === 0) return { done: 0, total: 0 };
  const done = rows.filter((r) => r.checkedAt).length;
  return { done, total: rows.length };
}