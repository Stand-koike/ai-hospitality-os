import { listGuests } from "@/lib/repositories/guests";
import { getGuestById } from "@/lib/repositories/guests";
import { listSafetyMoments } from "@/lib/repositories/moments";
import { buildStructuredSafetyHeaderLines } from "@/lib/allergies/structured-lines";
import { listGuestAllergies } from "@/lib/repositories/guest-allergies";
import { listDecisionLogForReservation } from "@/lib/repositories/decision-log";
import { listReservations } from "@/lib/repositories/reservations";
import { getRepeatMatchForReservation } from "@/lib/repositories/repeat-match";
import { listStaysForGuest } from "@/lib/repositories/stays";
import {
  normalizeEmail,
  normalizePersonName,
  normalizePhone,
} from "./name-normalize";
import {
  contactsOverlapOnUsableFields,
  hasUsableContactPair,
  isPlaceholderEmail,
  isPlaceholderPhone,
  usableNormalizedEmail,
  usableNormalizedPhone,
} from "./contact-placeholders";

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
  if (isPlaceholderEmail(a.contactEmail) || isPlaceholderEmail(b.contactEmail)) {
    return false;
  }
  if (isPlaceholderPhone(a.contactPhone) || isPlaceholderPhone(b.contactPhone)) {
    return false;
  }
  return true;
}

function peerHasConfirmedSafety(peerId: string): boolean {
  return listSafetyMoments(peerId).length > 0;
}

function contactUsableForPeerMatch(
  guest: NonNullable<ReturnType<typeof getGuestById>>,
): boolean {
  if (isPlaceholderEmail(guest.contactEmail)) return false;
  if (isPlaceholderPhone(guest.contactPhone)) return false;
  return hasUsableContactPair(guest.contactEmail, guest.contactPhone);
}

/** 実連絡先のみで矛盾なく重なる（片方ダミー可） */
function guestsUsableContactsAlign(
  a: NonNullable<ReturnType<typeof getGuestById>>,
  b: NonNullable<ReturnType<typeof getGuestById>>,
): boolean {
  if (
    normalizePersonName(a.displayName) !== normalizePersonName(b.displayName)
  ) {
    return false;
  }
  const emA = usableNormalizedEmail(a.contactEmail);
  const emB = usableNormalizedEmail(b.contactEmail);
  const phA = usableNormalizedPhone(a.contactPhone);
  const phB = usableNormalizedPhone(b.contactPhone);
  if (emA && emB && emA !== emB) return false;
  if (phA && phB && phA !== phB) return false;
  return contactsOverlapOnUsableFields(
    a.contactEmail,
    a.contactPhone,
    b.contactEmail,
    b.contactPhone,
  );
}

/** @deprecated alias */
function guestsHaveMatchingContacts(
  a: NonNullable<ReturnType<typeof getGuestById>>,
  b: NonNullable<ReturnType<typeof getGuestById>>,
): boolean {
  return guestsUsableContactsAlign(a, b);
}

function contactsFullyDifferent(
  a: NonNullable<ReturnType<typeof getGuestById>>,
  b: NonNullable<ReturnType<typeof getGuestById>>,
): boolean {
  const emA = a.contactEmail ? normalizeEmail(a.contactEmail) : null;
  const emB = b.contactEmail ? normalizeEmail(b.contactEmail) : null;
  const phA = a.contactPhone ? normalizePhone(a.contactPhone) : null;
  const phB = b.contactPhone ? normalizePhone(b.contactPhone) : null;
  if (emA && emB && phA && phB && emA !== emB && phA !== phB) return true;
  return false;
}

function contactsPartiallyAlign(
  a: NonNullable<ReturnType<typeof getGuestById>>,
  b: NonNullable<ReturnType<typeof getGuestById>>,
): boolean {
  if (guestsUsableContactsAlign(a, b)) return false;
  if (contactsFullyDifferent(a, b)) return false;
  if (!peerHasConfirmedSafety(b.id)) return false;
  if (
    contactsOverlapOnUsableFields(
      a.contactEmail,
      a.contactPhone,
      b.contactEmail,
      b.contactPhone,
    )
  ) {
    return true;
  }
  if (!hasUsableContactPair(b.contactEmail, b.contactPhone)) return true;
  const emA = a.contactEmail ? normalizeEmail(a.contactEmail) : null;
  const emB = b.contactEmail ? normalizeEmail(b.contactEmail) : null;
  const phA = a.contactPhone ? normalizePhone(a.contactPhone) : null;
  const phB = b.contactPhone ? normalizePhone(b.contactPhone) : null;
  if (emA && emB && emA === emB && phA && phB && phA !== phB) return true;
  if (phA && phB && phA === phB && emA && emB && emA !== emB) return true;
  if ((emA && emB && emA === emB) && (!phA || !phB)) return true;
  if ((phA && phB && phA === phB) && (!emA || !emB)) return true;
  return false;
}

export const PEER_SAFETY_CONFIRM_LINE =
  "要確認: 同名の別記録に安全情報あり・要本人確認";

export type PeerSafetyConfirmMeta = {
  label: string;
  sourceExcerpt: string;
};

function bothRealContactsMatch(
  a: NonNullable<ReturnType<typeof getGuestById>>,
  b: NonNullable<ReturnType<typeof getGuestById>>,
): boolean {
  const emA = usableNormalizedEmail(a.contactEmail);
  const emB = usableNormalizedEmail(b.contactEmail);
  const phA = usableNormalizedPhone(a.contactPhone);
  const phB = usableNormalizedPhone(b.contactPhone);
  return Boolean(emA && emB && emA === emB && phA && phB && phA === phB);
}

export function duplicatePeerSafetyContentLine(guestId: string): string | null {
  const { guest, dupes } = duplicatePeerGuests(guestId);
  if (!guest) return null;
  for (const peer of dupes) {
    if (guestsJudgedDifferentPeople(guestId, peer.id)) continue;
    if (!bothRealContactsMatch(guest, peer)) continue;
    const lines = buildStructuredSafetyHeaderLines(listGuestAllergies(peer.id));
    if (!lines[0]) continue;
    const body = lines[0].replace(/^【安全】/u, "").trim();
    if (body) return `別の記録にも【安全】: ${body.slice(0, 96)}`;
  }
  return null;
}

/** 同名だが連絡先不一致など — 健康内容は出さない */
export function duplicatePeerSafetyConfirmLine(guestId: string): string | null {
  return duplicatePeerSafetyConfirmMeta(guestId)?.label ?? null;
}

export function duplicatePeerSafetyConfirmMeta(
  guestId: string,
): PeerSafetyConfirmMeta | null {
  const { guest, dupes } = duplicatePeerGuests(guestId);
  if (!guest) return null;
  for (const peer of dupes) {
    if (guestsJudgedDifferentPeople(guestId, peer.id)) continue;
    if (!contactsPartiallyAlign(guest, peer)) continue;
    if (!peerHasConfirmedSafety(peer.id)) continue;
    const st = staySummary(peer.id);
    const last = st.lastOut ?? "前回滞在なし";
    return {
      label: PEER_SAFETY_CONFIRM_LINE,
      sourceExcerpt: `同名別登録（最終滞在 ${last} · 要本人確認）`,
    };
  }
  return null;
}

export function guestsJudgedDifferentPeople(
  guestId: string,
  peerId: string,
): boolean {
  for (const r of listReservations()) {
    if (r.guestId !== guestId && r.guestId !== peerId) continue;
    const otherId = r.guestId === guestId ? peerId : guestId;
    const match = getRepeatMatchForReservation(r.id);
    if (match?.status === "confirmed_different" && match.candidateGuestId === otherId) {
      return true;
    }
    if (
      listDecisionLogForReservation(r.id).some(
        (d) => d.action === "confirmed_different" && d.candidateGuestId === otherId,
      )
    ) {
      return true;
    }
  }
  return false;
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