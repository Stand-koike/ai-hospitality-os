import { listReservations } from "@/lib/repositories/reservations";
import { listStaysForGuest } from "@/lib/repositories/stays";

export type LastVisitDates = {
  checkInDate: string | null;
  checkOutDate: string | null;
  source: "completed_stay" | "past_reservation" | null;
};

/** Last visit dates: prefer completed stay; else latest linked reservation before current. */
export function resolveLastVisitDates(
  guestId: string,
  beforeCheckIn?: string | null,
): LastVisitDates {
  const stays = listStaysForGuest(guestId).filter((s) => s.status === "completed");
  if (stays.length > 0) {
    const last = [...stays].sort((a, b) =>
      b.checkOutDate.localeCompare(a.checkOutDate),
    )[0];
    return {
      checkInDate: last.checkInDate,
      checkOutDate: last.checkOutDate,
      source: "completed_stay",
    };
  }

  const linked = listReservations()
    .filter(
      (r) =>
        r.guestId === guestId &&
        r.guestResolutionStatus === "linked" &&
        (!beforeCheckIn || r.checkInDate < beforeCheckIn),
    )
    .sort((a, b) => b.checkOutDate.localeCompare(a.checkOutDate));

  const prev = linked[0];
  if (prev) {
    return {
      checkInDate: prev.checkInDate,
      checkOutDate: prev.checkOutDate,
      source: "past_reservation",
    };
  }

  return { checkInDate: null, checkOutDate: null, source: null };
}