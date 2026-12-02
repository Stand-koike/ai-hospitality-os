import { getFacilityToday } from "@/lib/brief/timezone";
import { isReturningGuest } from "@/lib/guests/repeat";
import { prepCompletionForReservation } from "@/lib/profiling/prep-checklist";
import {
  listDifferentMarkedForBrief,
  listPendingRepeatMatchesForBrief,
} from "@/lib/repositories/repeat-match";
import { listReservations } from "@/lib/repositories/reservations";

export type RecognitionBriefMetrics = {
  confirmPendingNames: string[];
  prepRemainingNames: string[];
  differentMarkedNames: string[];
  repeatRecognized: number;
  repeatTotal: number;
  prepDone: number;
  prepTotal: number;
};

function isConfirmedNewGuest(
  guestId: string | null,
  status: string,
): boolean {
  return (
    status === "linked" && !!guestId && guestId.length > 0 && !isReturningGuest(guestId)
  );
}

export function buildRecognitionBriefMetrics(
  today = getFacilityToday(),
): RecognitionBriefMetrics {
  const arrivals = listReservations().filter((r) => r.checkInDate === today);
  const confirmPending = listPendingRepeatMatchesForBrief(today);
  const differentMarked = listDifferentMarkedForBrief(today);

  const repeatTotal = arrivals.filter(
    (r) => !isConfirmedNewGuest(r.guestId, r.guestResolutionStatus),
  ).length;

  const repeatRecognized = arrivals.filter(
    (r) =>
      r.guestResolutionStatus === "linked" &&
      r.guestId &&
      isReturningGuest(r.guestId),
  ).length;

  let prepDone = 0;
  let prepTotal = 0;
  const prepRemainingNames: string[] = [];

  for (const r of arrivals) {
    if (
      r.guestResolutionStatus === "linked" &&
      r.guestId &&
      isReturningGuest(r.guestId)
    ) {
      const prep = prepCompletionForReservation(r.id);
      if (prep.total > 0) {
        prepTotal += prep.total;
        prepDone += prep.done;
        if (prep.done < prep.total) {
          prepRemainingNames.push(r.bookerName);
        }
      }
    }
  }

  return {
    confirmPendingNames: [...new Set(confirmPending.map((p) => p.bookerName))],
    prepRemainingNames: [...new Set(prepRemainingNames)],
    differentMarkedNames: differentMarked.map((d) => d.bookerName),
    repeatRecognized,
    repeatTotal,
    prepDone,
    prepTotal,
  };
}