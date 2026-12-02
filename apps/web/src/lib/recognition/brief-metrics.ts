import { getFacilityToday } from "@/lib/brief/timezone";
import { isReturningGuest } from "@/lib/guests/repeat";
import { prepCompletionForReservation } from "@/lib/profiling/prep-checklist";
import {
  listDifferentMarkedForBrief,
  listPendingRepeatMatchesForBrief,
} from "@/lib/repositories/repeat-match";
import { guestCallName } from "@/lib/guests/display-name";
import { getRepeatMatchForReservation } from "@/lib/repositories/repeat-match";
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

export function buildRecognitionBriefMetrics(
  today = getFacilityToday(),
): RecognitionBriefMetrics {
  const arrivals = listReservations().filter((r) => r.checkInDate === today);
  const confirmPending = listPendingRepeatMatchesForBrief(today);
  const differentMarked = listDifferentMarkedForBrief(today);

  const repeatArrivalIds = new Set(
    arrivals
      .filter((r) => {
        if (r.guestId && isReturningGuest(r.guestId)) return true;
        if (
          (r.guestResolutionStatus === "unresolved" ||
            r.guestResolutionStatus === "reconfirm") &&
          getRepeatMatchForReservation(r.id)
        ) {
          return true;
        }
        return false;
      })
      .map((r) => r.id),
  );
  const repeatTotal = repeatArrivalIds.size;

  const repeatRecognized = new Set(
    arrivals
      .filter(
        (r) =>
          r.guestResolutionStatus === "linked" &&
          r.guestId &&
          isReturningGuest(r.guestId),
      )
      .map((r) => r.id),
  ).size;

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
        if (prep.done < prep.total && r.guestId) {
          prepRemainingNames.push(guestCallName(r.guestId, r));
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