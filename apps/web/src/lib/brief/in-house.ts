import { listReservations } from "@/lib/repositories/reservations";

/** Guests currently staying: checked in on or before today, checkout after today. */
export function listInHouseReservations(today: string) {
  return listReservations().filter(
    (r) =>
      r.guestResolutionStatus === "linked" &&
      r.guestId &&
      r.checkInDate <= today &&
      r.checkOutDate > today,
  );
}