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

export function duplicateGuestIdHint(guestId: string): string | null {
  const guest = getGuestById(guestId);
  if (!guest) return null;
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
  if (dupes.length === 0) return null;

  const parts = [guest, ...dupes].map((g) => {
    const st = staySummary(g.id);
    const contactDiff =
      normalizeEmail(g.contactEmail) !== email ||
      normalizePhone(g.contactPhone) !== phone;
    return {
      name: g.displayName,
      stays: st.count,
      last: st.lastOut,
      contactDiff,
    };
  });

  const sameNameOnly =
    name &&
    parts.every((p) => normalizePersonName(p.name) === name) &&
    parts.some((p) => p.contactDiff);

  if (sameNameOnly && dupes.length >= 1) {
    const st = staySummary(guestId);
    const last = st.lastOut ?? "—";
    return `同じお名前の登録がもう${dupes.length}件（滞在${st.count}回・最終 ${last}・連絡先が異なる）`;
  }

  const st = staySummary(guestId);
  const last = st.lastOut ?? "—";
  return `同じお名前の登録がもう${dupes.length}件（滞在${st.count}回・最終 ${last}・連絡先が異なる）`;
}