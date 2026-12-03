import type { reservations } from "@/db/schema";
import { listStaysForGuest } from "@/lib/repositories/stays";
import { candidateDistinguishLine } from "./duplicate-guest-hints";
import {
  normalizeEmail,
  normalizePhone,
} from "./name-normalize";
import { getGuestById } from "@/lib/repositories/guests";

type Reservation = typeof reservations.$inferSelect;

export function candidateStayLine(guestId: string): string {
  const stays = listStaysForGuest(guestId).filter((s) => s.status === "completed");
  const byRes = new Set(stays.map((s) => s.reservationId));
  const last =
    stays
      .map((s) => s.checkOutDate)
      .sort()
      .at(-1) ?? null;
  return last
    ? `滞在${byRes.size}回 · 最終 ${last}`
    : `滞在${byRes.size}回 · 前回滞在なし`;
}

export function candidateContactDiffLine(
  reservation: Reservation,
  guestId: string,
): string | null {
  const guest = getGuestById(guestId);
  if (!guest) return null;
  const diffs: string[] = [];
  const resEmail = normalizeEmail(reservation.contactEmail);
  const gEmail = normalizeEmail(guest.contactEmail);
  if (resEmail && gEmail && resEmail !== gEmail) diffs.push("メール");
  const resPhone = normalizePhone(reservation.contactPhone);
  const gPhone = normalizePhone(guest.contactPhone);
  if (resPhone && gPhone && resPhone !== gPhone) diffs.push("電話");
  if (diffs.length === 0) return null;
  return `予約と比べ ${diffs.join("・")}が異なります`;
}

export function resolutionDuplicateBannerLine(): string | null {
  return null;
}

export function candidateCardExtras(
  reservation: Reservation,
  guestId: string,
): {
  stayLine: string;
  contactLine: string | null;
  duplicateLine: string | null;
  distinguishLine: string | null;
} {
  return {
    stayLine: candidateStayLine(guestId),
    contactLine: candidateContactDiffLine(reservation, guestId),
    duplicateLine: null,
    distinguishLine: candidateDistinguishLine(guestId),
  };
}