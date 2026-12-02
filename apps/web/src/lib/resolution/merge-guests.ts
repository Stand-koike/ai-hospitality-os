import { eq } from "drizzle-orm";
import { getDb } from "@/db/client";
import {
  guestMergeLog,
  guestMoments,
  guests,
  reservations,
  stays,
} from "@/db/schema";
import { appendRepeatMatchDecisionLog } from "@/lib/repositories/decision-log";
import { getGuestById } from "@/lib/repositories/guests";
import { newId } from "@/lib/ids";
import { nowIso } from "@/lib/time";

export function mergeGuestsIntoOne(input: {
  keepGuestId: string;
  mergeGuestId: string;
  decidedBy: string;
  reservationId?: string;
}) {
  const keep = getGuestById(input.keepGuestId);
  const merge = getGuestById(input.mergeGuestId);
  if (!keep || !merge) throw new Error("guest not found");
  if (input.keepGuestId === input.mergeGuestId) {
    throw new Error("same guest");
  }

  const db = getDb();
  db.update(reservations)
    .set({ guestId: input.keepGuestId })
    .where(eq(reservations.guestId, input.mergeGuestId))
    .run();
  db.update(stays)
    .set({ guestId: input.keepGuestId })
    .where(eq(stays.guestId, input.mergeGuestId))
    .run();
  db.update(guestMoments)
    .set({ guestId: input.keepGuestId })
    .where(eq(guestMoments.guestId, input.mergeGuestId))
    .run();

  db.delete(guests).where(eq(guests.id, input.mergeGuestId)).run();

  const at = nowIso();
  db.insert(guestMergeLog)
    .values({
      id: newId(),
      keepGuestId: input.keepGuestId,
      mergedGuestId: input.mergeGuestId,
      reservationId: input.reservationId ?? null,
      decidedBy: input.decidedBy,
      decidedAt: at,
      detailJson: JSON.stringify({
        keepName: keep.displayName,
        mergeName: merge.displayName,
      }),
    })
    .run();

  if (input.reservationId) {
    appendRepeatMatchDecisionLog({
      reservationId: input.reservationId,
      candidateGuestId: input.keepGuestId,
      action: "confirmed_same",
      decidedBy: input.decidedBy,
      detail: {
        mergedGuestId: input.mergeGuestId,
        mergedDisplayName: merge.displayName,
        kind: "guest_merge",
      },
    });
  }
}

export function findMergeableCandidatePair(
  candidates: { guestId: string; displayName: string }[],
): [typeof candidates[0], typeof candidates[0]] | null {
  for (let i = 0; i < candidates.length; i++) {
    for (let j = i + 1; j < candidates.length; j++) {
      const a = candidates[i];
      const b = candidates[j];
      const na = a.displayName.replace(/\s/g, "");
      const nb = b.displayName.replace(/\s/g, "");
      if (na === nb || (na.length >= 2 && nb.includes(na))) {
        return [a, b];
      }
    }
  }
  return null;
}