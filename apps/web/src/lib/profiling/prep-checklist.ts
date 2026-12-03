export type PrepCountableResult = { done: number; total: number };

/** Prep checklist removed — always zero. */
export function prepCompletionForReservation(reservationId: string): PrepCountableResult {
  void reservationId;
  return { done: 0, total: 0 };
}