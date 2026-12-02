import { listGuests } from "@/lib/repositories/guests";
import { getGuestById } from "@/lib/repositories/guests";
import {
  normalizeEmail,
  normalizePersonName,
  normalizePhone,
} from "./name-normalize";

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
  const ids = [guestId.slice(0, 8), ...dupes.map((d) => d.id.slice(0, 8))].join(
    " と ",
  );
  return `${guest.displayName} には ${ids} の登録があります。`;
}