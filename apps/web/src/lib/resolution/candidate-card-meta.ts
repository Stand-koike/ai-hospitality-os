import type { reservations } from "@/db/schema";
import { getGuestById } from "@/lib/repositories/guests";
import { listStaysForGuest } from "@/lib/repositories/stays";
import { duplicateGuestIdHint } from "./duplicate-guest-hints";
import {
  normalizeEmail,
  normalizePersonName,
  normalizePhone,
} from "./name-normalize";

type Reservation = typeof reservations.$inferSelect;

export function candidateStayLine(guestId: string): string {
  const stays = listStaysForGuest(guestId).filter((s) => s.status === "completed");
  const last =
    stays
      .map((s) => s.checkOutDate)
      .sort()
      .at(-1) ?? null;
  return `滞在${stays.length}回${last ? ` · 最終 ${last}` : ""}`;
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

export function resolutionDuplicateBannerLine(
  reservation: Reservation,
  candidateGuestId: string,
): string | null {
  const hint = duplicateGuestIdHint(candidateGuestId);
  if (hint) return hint;
  const guest = getGuestById(candidateGuestId);
  if (!guest) return null;
  const sameName =
    normalizePersonName(reservation.bookerName) ===
    normalizePersonName(guest.displayName);
  if (!sameName) return null;
  const contact = candidateContactDiffLine(reservation, candidateGuestId);
  if (!contact) return null;
  return `${candidateStayLine(candidateGuestId)} · ${contact}`;
}

export function candidateCardExtras(
  reservation: Reservation,
  guestId: string,
): { stayLine: string; contactLine: string | null; duplicateLine: string | null } {
  return {
    stayLine: candidateStayLine(guestId),
    contactLine: candidateContactDiffLine(reservation, guestId),
    duplicateLine: duplicateGuestIdHint(guestId),
  };
}