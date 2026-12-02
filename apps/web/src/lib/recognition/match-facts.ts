import { getReservationById } from "@/lib/repositories/reservations";
import { getGuestById } from "@/lib/repositories/guests";
import { listSafetyMoments } from "@/lib/repositories/moments";
import { getPartyByReservationId } from "@/lib/repositories/party";
import { listStaysForGuest } from "@/lib/repositories/stays";

export type RepeatMatchFacts = {
  headline: "repeat_return" | "same_name_register";
  lastStayCheckOut: string | null;
  lastRoomLabel: string | null;
  partySize: string | null;
  keyDislike: string | null;
  keyAllergy: string | null;
};

export function buildRepeatMatchFacts(
  guestId: string,
  reservationId: string,
): RepeatMatchFacts {
  void getGuestById(guestId);
  const reservation = getReservationById(reservationId);
  const completed = listStaysForGuest(guestId).filter((s) => s.status === "completed");
  const hasPast = completed.length > 0;
  const lastStay = completed
    .slice()
    .sort((a, b) => b.checkOutDate.localeCompare(a.checkOutDate))[0];

  let lastRoom: string | null = null;
  if (lastStay) {
    const pastRes = getReservationById(lastStay.reservationId);
    lastRoom = pastRes?.roomLabel ?? null;
  }

  const party = reservation ? getPartyByReservationId(reservationId) : null;
  const partySize = party
    ? `大人${party.adultsCount}・子ども${party.childrenCount}`
    : reservation?.guestCount
      ? `${reservation.guestCount}名`
      : null;

  const safety = listSafetyMoments(guestId);
  const allergy = safety.find((m) => m.categoryId === "health_allergy");
  const dislike = safety.find(
    (m) =>
      m.categoryId === "avoid_dislikes" &&
      !m.summary.includes("アレルギー"),
  );

  return {
    headline: hasPast ? "repeat_return" : "same_name_register",
    lastStayCheckOut: lastStay?.checkOutDate ?? null,
    lastRoomLabel: lastRoom,
    partySize,
    keyDislike: dislike?.summary ?? null,
    keyAllergy: allergy?.summary ?? null,
  };
}