import { getFacilityToday } from "@/lib/brief/timezone";
import { prepCompletionForReservation } from "@/lib/profiling/prep-checklist";
import { isReturningGuest } from "@/lib/guests/repeat";
import { getRepeatMatchForReservation } from "@/lib/repositories/repeat-match";
import { listReservations } from "@/lib/repositories/reservations";

export type RecognitionBriefMetrics = {
  repeatRecognized: number;
  repeatTotal: number;
  prepDone: number;
  prepTotal: number;
};

export function buildRecognitionBriefMetrics(
  today = getFacilityToday(),
): RecognitionBriefMetrics {
  const arrivals = listReservations().filter((r) => r.checkInDate === today);
  let repeatRecognized = 0;
  let repeatTotal = 0;
  let prepDone = 0;
  let prepTotal = 0;

  for (const r of arrivals) {
    const isRepeatCandidate =
      r.guestResolutionStatus === "linked" &&
      r.guestId &&
      isReturningGuest(r.guestId);
    const match = getRepeatMatchForReservation(r.id);
    const needsMatch = r.guestResolutionStatus === "unresolved" && match?.status === "pending";

    if (isRepeatCandidate || needsMatch) {
      repeatTotal += 1;
    }

    if (
      r.guestResolutionStatus === "linked" &&
      r.guestId &&
      isReturningGuest(r.guestId)
    ) {
      repeatRecognized += 1;
      const prep = prepCompletionForReservation(r.id);
      if (prep.total > 0) {
        prepTotal += prep.total;
        prepDone += prep.done;
      }
    }
  }

  return { repeatRecognized, repeatTotal, prepDone, prepTotal };
}