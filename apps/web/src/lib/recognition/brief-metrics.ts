import { getFacilityToday } from "@/lib/brief/timezone";
import { guestCallName } from "@/lib/guests/display-name";
import { isReturningGuest } from "@/lib/guests/repeat";
import { prepCompletionForReservation } from "@/lib/profiling/prep-checklist";
import {
  getRepeatMatchForReservation,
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

function arrivalGroupKey(
  r: ReturnType<typeof listReservations>[0],
): string {
  if (r.guestId) return `g:${r.guestId}`;
  return `r:${r.id}`;
}

export function buildRecognitionBriefMetrics(
  today = getFacilityToday(),
): RecognitionBriefMetrics {
  const arrivals = listReservations().filter((r) => r.checkInDate === today);
  const groups = new Map<string, (typeof arrivals)[0][]>();
  for (const r of arrivals) {
    const k = arrivalGroupKey(r);
    const list = groups.get(k) ?? [];
    list.push(r);
    groups.set(k, list);
  }

  const confirmPending = listPendingRepeatMatchesForBrief(today);
  const differentMarked = listDifferentMarkedForBrief(today);

  const repeatTotal = groups.size;

  let repeatRecognized = 0;
  for (const [, rows] of groups) {
    const anyLinked = rows.some((r) => r.guestResolutionStatus === "linked");
    const anyDifferent = rows.some((r) => {
      const m = getRepeatMatchForReservation(r.id);
      return m?.status === "confirmed_different";
    });
    const anyReturningLinked = rows.some(
      (r) =>
        r.guestResolutionStatus === "linked" &&
        r.guestId &&
        isReturningGuest(r.guestId),
    );
    const noPending = rows.every((r) => {
      const m = getRepeatMatchForReservation(r.id);
      return !m || m.status !== "pending";
    });
    if (
      anyDifferent ||
      (anyLinked && noPending) ||
      (anyReturningLinked && noPending)
    ) {
      repeatRecognized++;
    }
  }

  type GroupPrep = { done: number; total: number; name: string };
  const prepByGroup = new Map<string, GroupPrep>();

  for (const r of arrivals) {
    if (r.guestResolutionStatus !== "linked" || !r.guestId) continue;
    if (!isReturningGuest(r.guestId)) continue;
    const key = arrivalGroupKey(r);
    const prep = prepCompletionForReservation(r.id);
    if (prep.total === 0) continue;
    const prev = prepByGroup.get(key) ?? {
      done: 0,
      total: 0,
      name: guestCallName(r.guestId, r),
    };
    prepByGroup.set(key, {
      done: prev.done + prep.done,
      total: prev.total + prep.total,
      name: prev.name,
    });
  }

  let prepDone = 0;
  let prepTotal = 0;
  const prepRemainingNames: string[] = [];
  for (const [, p] of prepByGroup) {
    if (p.total === 0) continue;
    prepTotal++;
    if (p.done >= p.total) prepDone++;
    else prepRemainingNames.push(p.name);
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