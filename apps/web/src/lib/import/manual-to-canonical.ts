import type { CanonicalHeader } from "./canonical";

export type ManualReservationInput = {
  walkIn?: boolean | string;
  externalReservationId?: string;
  guestName: string;
  checkIn: string;
  checkOut: string;
  email?: string;
  phone?: string;
  guestNameKana?: string;
  guestCount?: string;
  room?: string;
  source?: string;
  bookedAt?: string;
  notes?: string;
};

export function manualToCanonicalRow(
  input: ManualReservationInput,
): Record<CanonicalHeader, string> {
  const walkIn =
    input.walkIn === true ||
    input.walkIn === "true" ||
    input.walkIn === "1";
  let externalId = (input.externalReservationId ?? "").trim();
  if (!externalId && walkIn) {
    externalId = `WALKIN-${Date.now()}`;
  }
  return {
    external_reservation_id: externalId,
    guest_name: input.guestName,
    check_in: input.checkIn,
    check_out: input.checkOut,
    email: input.email ?? "",
    phone: input.phone ?? "",
    guest_name_kana: input.guestNameKana ?? "",
    guest_count: input.guestCount ?? "",
    room: input.room ?? "",
    source: input.source ?? "",
    booked_at: input.bookedAt ?? "",
    notes: input.notes ?? "",
  };
}
