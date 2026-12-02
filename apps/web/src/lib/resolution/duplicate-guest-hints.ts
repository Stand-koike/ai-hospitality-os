import { listGuests } from "@/lib/repositories/guests";
import { getGuestById } from "@/lib/repositories/guests";
import { listStaysForGuest } from "@/lib/repositories/stays";
import {
  normalizeEmail,
  normalizePersonName,
  normalizePhone,
} from "./name-normalize";

function staySummary(guestId: string): { count: number; lastOut: string | null } {
  const stays = listStaysForGuest(guestId).filter((s) => s.status === "completed");
  const lastOut = stays
    .map((s) => s.checkOutDate)
    .sort()
    .at(-1) ?? null;
  return { count: stays.length, lastOut };
}

export function duplicatePeerGuests(guestId: string) {
  const guest = getGuestById(guestId);
  if (!guest) return { guest: null, dupes: [] as ReturnType<typeof listGuests> };
  const email = normalizeEmail(guest.contactEmail);
  const phone = normalizePhone(guest.contactPhone);
  const name = normalizePersonName(guest.displayName);

  const dupes = listGuests().filter((g) => {
    if (g.id === guestId) return false;
    const sameName = name && normalizePersonName(g.displayName) === name;
    const sameEmail = email && normalizeEmail(g.contactEmail) === email;
    const samePhone = phone && normalizePhone(g.contactPhone) === phone;
    return sameName || sameEmail || samePhone;
  });
  return { guest, dupes };
}

export function duplicateGuestIdHint(guestId: string): string | null {
  const { guest, dupes } = duplicatePeerGuests(guestId);
  if (!guest || dupes.length === 0) return null;

  const peer = dupes[0]!;
  const peerStay = staySummary(peer.id);
  const name = normalizePersonName(guest.displayName);
  const sameNamePeers = dupes.filter(
    (g) => name && normalizePersonName(g.displayName) === name,
  );

  const contactDiff =
    (guest.contactEmail &&
      peer.contactEmail &&
      normalizeEmail(guest.contactEmail) !== normalizeEmail(peer.contactEmail)) ||
    (guest.contactPhone &&
      peer.contactPhone &&
      normalizePhone(guest.contactPhone) !== normalizePhone(peer.contactPhone));

  const last =
    peerStay.lastOut != null ? peerStay.lastOut : "前回滞在: なし";

  if (sameNamePeers.length >= 1 && contactDiff) {
    return `同じお名前の登録がもう${dupes.length}件（相手は滞在${peerStay.count}回・最終 ${last}・連絡先が異なる）`;
  }
  if (sameNamePeers.length >= 1) {
    return `同じお名前の登録がもう${dupes.length}件（相手は滞在${peerStay.count}回・最終 ${last}）`;
  }

  const st = staySummary(guestId);
  const selfLast = st.lastOut != null ? st.lastOut : "前回滞在: なし";
  return `同じお名前の登録がもう${dupes.length}件（滞在${st.count}回・最終 ${selfLast}）`;
}

/** 紐付け確認で既存（滞在が多い）方を優先 */
export function preferPrimaryDuplicateGuestId(
  reservationBooker: string,
  candidateIds: string[],
): string | null {
  const target = normalizePersonName(reservationBooker);
  let best: { id: string; stays: number; earliest: string } | null = null;
  for (const id of candidateIds) {
    const g = getGuestById(id);
    if (!g || normalizePersonName(g.displayName) !== target) continue;
    const st = staySummary(id);
    const created = g.createdAt;
    if (
      !best ||
      st.count > best.stays ||
      (st.count === best.stays && created < best.earliest)
    ) {
      best = { id, stays: st.count, earliest: created };
    }
  }
  return best?.id ?? null;
}