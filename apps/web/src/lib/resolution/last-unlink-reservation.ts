import { eq, desc } from "drizzle-orm";
import { getDb } from "@/db/client";
import { repeatMatchDecisionLog } from "@/db/schema";

/** 直近の紐付け解除に使う予約 ID（PAST 予約は避ける） */
export function lastUnlinkedReservationIdForGuest(
  guestId: string,
): string | undefined {
  const rows = getDb()
    .select()
    .from(repeatMatchDecisionLog)
    .where(eq(repeatMatchDecisionLog.candidateGuestId, guestId))
    .orderBy(desc(repeatMatchDecisionLog.decidedAt))
    .all();
  const hit = rows.find((r) => r.action === "unlinked");
  if (!hit) return undefined;
  if (/-PAST/i.test(hit.reservationId)) {
    const newer = rows.find(
      (r) => r.action === "unlinked" && !/-PAST/i.test(r.reservationId),
    );
    return newer?.reservationId ?? hit.reservationId;
  }
  return hit.reservationId;
}