import { buildGuestSummary } from "@/lib/guests/summary";
import { syncPrepChecklistRows } from "@/lib/repositories/prep-checklist";

/** 解除レビュー・外す・元に戻す後に、いまの滞在予約の prep を再生成する */
export function syncPrepAfterGuestRecordChange(guestId: string): void {
  const summary = buildGuestSummary(guestId);
  const currentId = summary?.currentReservation?.id;
  if (currentId) {
    syncPrepChecklistRows(guestId, currentId);
  }
}