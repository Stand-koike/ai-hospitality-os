import type { reservations } from "@/db/schema";
import { getGuestById } from "@/lib/repositories/guests";
import { listStaysForGuest } from "@/lib/repositories/stays";
import { duplicateGuestIdHint, duplicatePeerGuests } from "./duplicate-guest-hints";
import { normalizeEmail, normalizePhone } from "./name-normalize";

type Reservation = typeof reservations.$inferSelect;

export function candidateStayLine(guestId: string): string {
  const stays = listStaysForGuest(guestId).filter((s) => s.status === "completed");
  const last =
    stays
      .map((s) => s.checkOutDate)
      .sort()
      .at(-1) ?? null;
  return last ? `滞在${stays.length}回 · 最終 ${last}` : `滞在${stays.length}回 · 前回滞在: なし`;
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

/** バナー重複は候補カード側に集約（二重表示しない） */
export function resolutionDuplicateBannerLine(
  _reservation: Reservation,
  _candidateGuestId: string,
): string | null {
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
  const { dupes } = duplicatePeerGuests(guestId);
  const peer = dupes[0];
  let distinguishLine: string | null = null;
  if (peer) {
    const email = getGuestById(guestId)?.contactEmail?.trim();
    const peerEmail = peer.contactEmail?.trim();
    const bits: string[] = [];
    if (email && peerEmail && email !== peerEmail) bits.push(`メール ${email}`);
    if (peer.contactPhone && getGuestById(guestId)?.contactPhone) {
      bits.push(`電話 ${getGuestById(guestId)!.contactPhone}`);
    }
    if (bits.length) distinguishLine = `この登録: ${bits.join(" · ")}`;
  }
  return {
    stayLine: candidateStayLine(guestId),
    contactLine: candidateContactDiffLine(reservation, guestId),
    duplicateLine: duplicateGuestIdHint(guestId),
    distinguishLine,
  };
}