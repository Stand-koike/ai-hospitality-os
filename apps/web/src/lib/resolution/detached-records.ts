import { and, eq } from "drizzle-orm";
import { guestMoments, timelineEntries } from "@/db/schema";
import { getDb } from "@/db/client";
import { DETACHED_GUEST_ID } from "@/lib/guests/detached-guest";
import { claimDetachedAvoidancesForGuest } from "@/lib/repositories/guest-avoid";

export type ClaimedRecordCounts = {
  moments: number;
  timelineEntries: number;
  avoidances: number;
};

/**
 * 紐付け解除で退避した記録を、再紐付け先のお客様へ引き継ぐ。
 * 記録は予約に紐付けて保持されており、ここで初めて次のお客様に渡る。
 */
export function claimDetachedRecordsForReservation(
  reservationId: string,
  guestId: string,
  actor: string,
): ClaimedRecordCounts {
  const db = getDb();
  const moments = db
    .update(guestMoments)
    .set({ guestId })
    .where(
      and(
        eq(guestMoments.guestId, DETACHED_GUEST_ID),
        eq(guestMoments.relatedReservationId, reservationId),
      ),
    )
    .run();
  const timelineEntriesResult = db
    .update(timelineEntries)
    .set({ guestId })
    .where(
      and(
        eq(timelineEntries.guestId, DETACHED_GUEST_ID),
        eq(timelineEntries.relatedReservationId, reservationId),
      ),
    )
    .run();
  const avoidances = claimDetachedAvoidancesForGuest({
    reservationId,
    guestId,
    actor,
  });
  return {
    moments: moments.changes,
    timelineEntries: timelineEntriesResult.changes,
    avoidances,
  };
}
