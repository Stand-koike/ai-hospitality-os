import { createGuestMoment } from "@/lib/repositories/moments";
import type { PartyInput } from "@/lib/repositories/party";

/** Build companions Moment summary from reservation party form data. */
export function partyInputToCompanionSummary(input: PartyInput): string {
  const parts = [
    `大人${input.adultsCount}`,
    `子ども${input.childrenCount}`,
  ];
  if (input.relationshipLabel?.trim()) {
    parts.push(input.relationshipLabel.trim());
  }
  let s = parts.join("・");
  if (input.memberNames?.trim()) {
    s += `（${input.memberNames.trim()}）`;
  }
  return s.slice(0, 500);
}

export function syncCompanionMomentFromParty(
  guestId: string,
  reservationId: string,
  input: PartyInput,
) {
  return createGuestMoment({
    guestId,
    categoryId: "companions",
    summary: partyInputToCompanionSummary(input),
    presetKey: "party_sync",
    relatedReservationId: reservationId,
    createdOrigin: "link_auto",
  });
}