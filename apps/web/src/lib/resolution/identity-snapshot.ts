import {
  normalizeEmail,
  normalizePersonName,
  normalizePhone,
} from "./name-normalize";

export type IdentitySnapshot = {
  bookerName: string;
  guestNameKana: string | null;
  contactEmail: string | null;
  contactPhone: string | null;
};

export function buildIdentitySnapshot(input: {
  bookerName: string;
  guestNameKana?: string | null;
  contactEmail?: string | null;
  contactPhone?: string | null;
}): IdentitySnapshot {
  return {
    bookerName: input.bookerName.trim(),
    guestNameKana: input.guestNameKana?.trim() || null,
    contactEmail: input.contactEmail?.trim() || null,
    contactPhone: input.contactPhone?.trim() || null,
  };
}

export function serializeIdentitySnapshot(s: IdentitySnapshot): string {
  return JSON.stringify(s);
}

export function parseIdentitySnapshot(raw: string | null): IdentitySnapshot | null {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as IdentitySnapshot;
  } catch {
    return null;
  }
}

export function identityChanged(
  atLink: IdentitySnapshot | null,
  current: IdentitySnapshot,
): boolean {
  if (!atLink) return false;
  const norms = (s: IdentitySnapshot) => ({
    name: normalizePersonName(s.bookerName),
    kana: normalizePersonName(s.guestNameKana ?? ""),
    email: normalizeEmail(s.contactEmail),
    phone: normalizePhone(s.contactPhone),
  });
  const a = norms(atLink);
  const b = norms(current);
  return a.name !== b.name || a.kana !== b.kana || a.email !== b.email || a.phone !== b.phone;
}