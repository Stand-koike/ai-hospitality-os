import { listGuests } from "@/lib/repositories/guests";
import { getGuestById } from "@/lib/repositories/guests";
import { listSafetyMoments } from "@/lib/repositories/moments";
import { safetyHighlightLines } from "@/lib/guests/safety-highlights";
import { listStaysForGuest } from "@/lib/repositories/stays";
import {
  normalizeEmail,
  normalizePersonName,
  normalizePhone,
} from "./name-normalize";

function staySummary(guestId: string): { count: number; lastOut: string | null } {
  const stays = listStaysForGuest(guestId).filter((s) => s.status === "completed");
  const byRes = new Set(stays.map((s) => s.reservationId));
  const lastOut = stays
    .map((s) => s.checkOutDate)
    .sort()
    .at(-1) ?? null;
  return { count: byRes.size, lastOut };
}

function guestsShareNormalizedContact(
  a: NonNullable<ReturnType<typeof getGuestById>>,
  b: NonNullable<ReturnType<typeof getGuestById>>,
): boolean {
  const emA = a.contactEmail ? normalizeEmail(a.contactEmail) : null;
  const emB = b.contactEmail ? normalizeEmail(b.contactEmail) : null;
  if (emA && emB && emA === emB) return true;
  const phA = a.contactPhone ? normalizePhone(a.contactPhone) : null;
  const phB = b.contactPhone ? normalizePhone(b.contactPhone) : null;
  if (phA && phB && phA === phB) return true;
  return false;
}

/** 名前・メール・電話がすべて一致（同一人物の別登録） */
export function guestsAreExactSameRecord(
  a: NonNullable<ReturnType<typeof getGuestById>>,
  b: NonNullable<ReturnType<typeof getGuestById>>,
): boolean {
  if (normalizePersonName(a.displayName) !== normalizePersonName(b.displayName)) {
    return false;
  }
  const emA = a.contactEmail ? normalizeEmail(a.contactEmail) : null;
  const emB = b.contactEmail ? normalizeEmail(b.contactEmail) : null;
  if (!emA || !emB || emA !== emB) return false;
  const phA = a.contactPhone ? normalizePhone(a.contactPhone) : null;
  const phB = b.contactPhone ? normalizePhone(b.contactPhone) : null;
  if (!phA || !phB || phA !== phB) return false;
  return true;
}

function peerHasAnySafety(peerId: string): boolean {
  if (listSafetyMoments(peerId).length > 0) return true;
  return safetyHighlightLines(peerId).some(
    (l) => l.startsWith("【安全】") || l.startsWith("要確認"),
  );
}

export const PEER_SAFETY_CONFIRM_LINE =
  "要確認: 同名の別記録に【安全】あり・要本人確認";

export function duplicatePeerSafetyContentLine(guestId: string): string | null {
  const { guest, dupes } = duplicatePeerGuests(guestId);
  if (!guest) return null;
  for (const peer of dupes) {
    if (!guestsAreExactSameRecord(guest, peer)) continue;
    const line = safetyHighlightLines(peer.id).find(
      (l) => l.startsWith("【安全】") || l.startsWith("要確認"),
    );
    if (!line) continue;
    const body = line
      .replace(/^要確認（紐付け解除後）【安全】/u, "")
      .replace(/^要確認（紐付け解除後）:\s*/u, "")
      .replace(/^要確認:\s*アレルギーの可能性\s*[—–-]\s*/u, "")
      .replace(/^【安全】/u, "")
      .trim();
    if (body) return `別の記録にも【安全】: ${body.slice(0, 96)}`;
  }
  return null;
}

/** 同名だが連絡先不一致など — 健康内容は出さない */
export function duplicatePeerSafetyConfirmLine(guestId: string): string | null {
  const { guest, dupes } = duplicatePeerGuests(guestId);
  if (!guest) return null;
  for (const peer of dupes) {
    if (guestsAreExactSameRecord(guest, peer)) continue;
    if (!peerHasAnySafety(peer.id)) continue;
    return PEER_SAFETY_CONFIRM_LINE;
  }
  return null;
}

export function duplicatePeerGuests(guestId: string) {
  const guest = getGuestById(guestId);
  if (!guest) return { guest: null, dupes: [] as ReturnType<typeof listGuests> };
  const name = normalizePersonName(guest.displayName);

  const dupes = listGuests().filter((g) => {
    if (g.id === guestId) return false;
    return name && normalizePersonName(g.displayName) === name;
  });
  return { guest, dupes };
}

export function resolutionSameNameWarningLine(
  reservationBooker: string,
  candidateIds: string[],
): string | null {
  const target = normalizePersonName(reservationBooker);
  const sameNameIds = candidateIds.filter((id) => {
    const g = getGuestById(id);
    return g && normalizePersonName(g.displayName) === target;
  });
  if (sameNameIds.length < 2) return null;
  const peerCount = sameNameIds.length - 1;
  const peerId = sameNameIds.find((id) => id !== candidateIds[0]) ?? sameNameIds[1];
  if (!peerId) return null;
  const st = staySummary(peerId);
  const last = st.lastOut ?? "前回滞在なし";
  const g0 = getGuestById(sameNameIds[0]!);
  const g1 = getGuestById(peerId);
  const contactDiff =
    g0 &&
    g1 &&
    ((g0.contactEmail &&
      g1.contactEmail &&
      normalizeEmail(g0.contactEmail) !== normalizeEmail(g1.contactEmail)) ||
      (g0.contactPhone &&
        g1.contactPhone &&
        normalizePhone(g0.contactPhone) !== normalizePhone(g1.contactPhone)));
  if (contactDiff) {
    return `同じお名前の登録がもう${peerCount}件（相手は滞在${st.count}回・${last}・連絡先が異なる）`;
  }
  return `同じお名前の登録がもう${peerCount}件（相手は滞在${st.count}回・${last}）`;
}

export function duplicateGuestIdHint(guestId: string): string | null {
  const { guest, dupes } = duplicatePeerGuests(guestId);
  if (!guest || dupes.length === 0) return null;
  const peer = dupes[0]!;
  const st = staySummary(peer.id);
  const last = st.lastOut ?? "前回滞在なし";
  const contactDiff =
    (guest.contactEmail &&
      peer.contactEmail &&
      normalizeEmail(guest.contactEmail) !== normalizeEmail(peer.contactEmail)) ||
    (guest.contactPhone &&
      peer.contactPhone &&
      normalizePhone(guest.contactPhone) !== normalizePhone(peer.contactPhone));
  if (contactDiff) {
    return `同じお名前の登録がもう${dupes.length}件（相手は滞在${st.count}回・${last}・連絡先が異なる）`;
  }
  return `同じお名前の登録がもう${dupes.length}件（相手は滞在${st.count}回・${last}）`;
}

export function candidateDistinguishLine(guestId: string): string | null {
  const guest = getGuestById(guestId);
  if (!guest) return null;
  const st = staySummary(guestId);
  const safety = listSafetyMoments(guestId).length;
  const bits: string[] = [];
  if (st.lastOut) bits.push(`前回 ${st.lastOut}`);
  else bits.push("前回滞在なし");
  if (guest.contactEmail) bits.push(`メール ${guest.contactEmail}`);
  else if (guest.contactPhone) bits.push(`電話 ${guest.contactPhone}`);
  if (safety > 0) bits.push("【安全】記録あり");
  return bits.length ? `この登録: ${bits.join(" · ")}` : null;
}

function guestMatchesBooker(
  guest: NonNullable<ReturnType<typeof getGuestById>>,
  booker: string,
  bookerKana?: string | null,
): boolean {
  if (normalizePersonName(guest.displayName) === normalizePersonName(booker)) {
    return true;
  }
  if (
    bookerKana?.trim() &&
    guest.nameKana?.trim() &&
    normalizePersonName(guest.nameKana) === normalizePersonName(bookerKana)
  ) {
    return true;
  }
  return false;
}

export function preferPrimaryDuplicateGuestId(
  reservationBooker: string,
  candidateIds: string[],
  bookerKana?: string | null,
): string | null {
  let best: {
    id: string;
    stays: number;
    safety: number;
    updated: string;
    created: string;
  } | null = null;
  for (const id of candidateIds) {
    const g = getGuestById(id);
    if (!g || !guestMatchesBooker(g, reservationBooker, bookerKana)) continue;
    const st = staySummary(id);
    const safety = listSafetyMoments(id).length;
    const updated = g.updatedAt;
    const created = g.createdAt;
    const score = {
      id,
      stays: st.count,
      safety,
      updated,
      created,
    };
    if (!best) {
      best = score;
      continue;
    }
    if (score.safety > best.safety) best = score;
    else if (score.safety === best.safety) {
      if (score.updated > best.updated) best = score;
      else if (score.updated === best.updated && score.created < best.created) {
        best = score;
      }
    }
  }
  return best?.id ?? null;
}

/** @deprecated use duplicatePeerSafetyContentLine */
export function duplicatePeerSafetyLine(guestId: string): string | null {
  return duplicatePeerSafetyContentLine(guestId);
}

/** 解像度確認パネル用（内容は出さない） */
export function resolutionPeerSafetyNote(
  candidateGuestId: string,
  candidateIds: string[],
): string | null {
  const self = getGuestById(candidateGuestId);
  if (!self) return null;
  for (const id of candidateIds) {
    if (id === candidateGuestId) continue;
    const peer = getGuestById(id);
    if (!peer) continue;
    const sameName =
      normalizePersonName(peer.displayName) ===
      normalizePersonName(self.displayName);
    if (!sameName) continue;
    if (listSafetyMoments(peer.id).length > 0) {
      if (guestsShareNormalizedContact(self, peer)) {
        return "相手にも【安全】記録あり（連絡先一致の別登録）";
      }
      return "相手にも【安全】記録あり";
    }
  }
  return null;
}

export function safetyPeerWarningForLink(
  candidateGuestId: string,
  candidateIds: string[],
): string | null {
  if (listSafetyMoments(candidateGuestId).length > 0) return null;
  const peer = candidateIds.find(
    (id) => id !== candidateGuestId && listSafetyMoments(id).length > 0,
  );
  if (!peer) return null;
  return resolutionPeerSafetyNote(candidateGuestId, candidateIds) ?? "相手にも【安全】記録あり";
}