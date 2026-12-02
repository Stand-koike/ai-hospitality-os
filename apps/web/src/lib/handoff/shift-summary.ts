import { and, eq, gt } from "drizzle-orm";
import { guestMoments } from "@/db/schema";
import { getDb } from "@/db/client";
import {
  listHandoffsByAuthorSince,
  listPendingActionRequired,
} from "@/lib/repositories/handoff";

export type ShiftEndSummary = {
  shiftStartedAt: string;
  recordedHandoffs: ReturnType<typeof listHandoffsByAuthorSince>;
  recordedMoments: { id: string; guestId: string; summary: string; recordedAt: string }[];
  stillUnackedActionRequired: ReturnType<typeof listPendingActionRequired>;
};

export function buildShiftEndSummary(
  staffName: string,
  shiftStartedAt: string,
): ShiftEndSummary {
  const recordedHandoffs = listHandoffsByAuthorSince(staffName, shiftStartedAt);
  const recordedMoments = getDb()
    .select({
      id: guestMoments.id,
      guestId: guestMoments.guestId,
      summary: guestMoments.summary,
      recordedAt: guestMoments.recordedAt,
    })
    .from(guestMoments)
    .where(
      and(
        eq(guestMoments.createdBy, staffName),
        gt(guestMoments.recordedAt, shiftStartedAt),
      ),
    )
    .all();

  return {
    shiftStartedAt,
    recordedHandoffs,
    recordedMoments,
    stillUnackedActionRequired: listPendingActionRequired(),
  };
}