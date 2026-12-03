import { listReservations } from "@/lib/repositories/reservations";
import { getRepeatMatchForReservation } from "@/lib/repositories/repeat-match";

/**
 * 誤紐付け疑い・未確定の予約には rel を自動付けない。
 */
export function relatedReservationIdForCapture(
  guestId: string,
  candidate: string | null | undefined,
): string | null {
  if (!candidate) return null;
  const res = listReservations().find((r) => r.id === candidate);
  if (!res || res.guestId !== guestId) return null;
  if (res.guestResolutionStatus === "reconfirm") return null;
  const match = getRepeatMatchForReservation(res.id);
  if (match?.status === "pending") return null;
  return res.id;
}