import { desc, eq } from "drizzle-orm";
import { repeatMatchDecisionLog } from "@/db/schema";
import { getDb } from "@/db/client";
import { newId } from "@/lib/ids";
import { nowIso } from "@/lib/time";

export type DecisionAction =
  | "suggested"
  | "created_new"
  | "confirmed_same"
  | "confirmed_different"
  | "unlinked"
  | "undone"
  | "reconfirm_required"
  | "deferred"
  | "prep_checked"
  | "prep_unchecked"
  | "unlink_review_keep"
  | "unlink_review_discard"
  | "moment_restored";

export function appendRepeatMatchDecisionLog(input: {
  reservationId: string;
  candidateGuestId?: string | null;
  action: DecisionAction;
  decidedBy: string;
  detail?: Record<string, unknown>;
}) {
  getDb()
    .insert(repeatMatchDecisionLog)
    .values({
      id: newId(),
      reservationId: input.reservationId,
      candidateGuestId: input.candidateGuestId ?? null,
      action: input.action,
      decidedBy: input.decidedBy,
      decidedAt: nowIso(),
      detailJson: input.detail ? JSON.stringify(input.detail) : null,
    })
    .run();
}

export function listDecisionLogForReservation(reservationId: string) {
  return getDb()
    .select()
    .from(repeatMatchDecisionLog)
    .where(eq(repeatMatchDecisionLog.reservationId, reservationId))
    .orderBy(desc(repeatMatchDecisionLog.decidedAt))
    .all();
}