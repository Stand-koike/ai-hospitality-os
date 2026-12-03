import type { reservations } from "@/db/schema";
import { getGuestById } from "@/lib/repositories/guests";

type Reservation = typeof reservations.$inferSelect;

const PROXY_HINT =
  /代理|ご家族|秘書|配偶|妹が予約|兄が予約|が代理|代理予約/;

export function isProxyReservation(reservation: Reservation | null | undefined): boolean {
  if (!reservation?.notes) return false;
  return PROXY_HINT.test(reservation.notes);
}

/** 実際に泊まる方の呼び名（1つ） */
export function guestCallName(
  guestId: string,
  reservation?: Reservation | null,
): string {
  const guest = getGuestById(guestId);
  if (!guest) return "お客様";
  if (reservation && isProxyReservation(reservation)) {
    return guest.preferredCallName?.trim() || guest.displayName;
  }
  return (
    guest.preferredCallName?.trim() ||
    guest.displayName ||
    reservation?.bookerName ||
    "お客様"
  );
}

/** 代理予約の予約者表記（従） */
export function proxyBookerLine(reservation: Reservation | null | undefined): string | null {
  if (!reservation || !isProxyReservation(reservation)) return null;
  return `ご予約: ${reservation.bookerName}様（代理）`;
}

export function arrivalDisplayForReservation(r: Reservation): {
  callName: string;
  proxyLine: string | null;
} {
  if (r.guestId && r.guestResolutionStatus === "linked") {
    return {
      callName: guestCallName(r.guestId, r),
      proxyLine: proxyBookerLine(r),
    };
  }
  return { callName: r.bookerName, proxyLine: null };
}