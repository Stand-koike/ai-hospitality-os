import { listReservations } from "@/lib/repositories/reservations";
import { listStaysForGuest } from "@/lib/repositories/stays";

/** F4: returning guest — completed stay OR 2+ linked reservations (re-booking). */
export function isReturningGuest(guestId: string): boolean {
  const stays = listStaysForGuest(guestId);
  if (stays.some((s) => s.status === "completed")) return true;
  const linkedCount = listReservations().filter(
    (r) => r.guestId === guestId && r.guestResolutionStatus === "linked",
  ).length;
  return linkedCount >= 2;
}