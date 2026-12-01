import { getFacilityToday } from "@/lib/brief/timezone";
import { getReservationById } from "@/lib/repositories/reservations";
import { createCapturePrompt } from "@/lib/repositories/capture-prompts";

export function markCheckInComplete(reservationId: string) {
  const reservation = getReservationById(reservationId);
  if (!reservation) {
    return { ok: false as const, error: "予約が見つかりません" };
  }
  if (reservation.guestResolutionStatus !== "linked" || !reservation.guestId) {
    return { ok: false as const, error: "Guest に紐付いていません" };
  }
  const today = getFacilityToday();
  if (reservation.checkInDate !== today) {
    return {
      ok: false as const,
      error: "チェックイン日が今日ではない予約です",
    };
  }

  const prompt = createCapturePrompt(
    reservation.guestId,
    reservation.id,
    "after_check_in",
    today,
  );

  return { ok: true as const, prompt };
}