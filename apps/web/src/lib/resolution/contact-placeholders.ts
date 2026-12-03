import { normalizeEmail, normalizePhone } from "./name-normalize";

const DUMMY_LOCAL_PART =
  /^(none|noemail|nomail|no-mail|test|xxx|dummy|placeholder|null)$/i;

const DUMMY_EMAIL_DOMAINS =
  /^(xxx\.com|example\.(com|invalid|test)|hotel\.example|test\.com|invalid|localhost)$/i;

function digitsOnly(phone: string): string {
  return phone.replace(/\D/g, "");
}

function isStrictDigitSequence(digits: string): boolean {
  if (digits.length < 8) return false;
  const asc = "012345678901234567890";
  const desc = "98765432109876543210";
  return asc.includes(digits) || desc.includes(digits);
}

function plausibleJapanesePhone(digits: string): boolean {
  return /^0(1[1-9]\d{8,9}|[1-9]\d{8,9})$/.test(digits) && digits.length >= 10;
}

/** 090-0000-0000, 0000000000 など（市外局番付き固定電話は除外） */
export function isSequentialOrRepeatedDigits(digits: string): boolean {
  if (digits.length < 8) return false;
  if (plausibleJapanesePhone(digits) && !/^(\d)\1+$/.test(digits)) {
    if (digits.replace(/0/gu, "").length >= 4) return false;
  }
  if (/^0+$/.test(digits)) return true;
  if (/^(\d)\1+$/.test(digits)) return true;
  if (isStrictDigitSequence(digits)) return true;
  if (/^0{3,}\d{3,}0{3,}$/.test(digits)) return true;
  if (digits.length >= 10 && digits.replace(/0/gu, "").length <= 1) return true;
  if (/^0900{6,}$/.test(digits)) return true;
  return false;
}

export function isPlaceholderEmail(email: string | null | undefined): boolean {
  const raw = email?.trim();
  if (!raw) return true;
  const em = normalizeEmail(raw);
  const at = em.indexOf("@");
  if (at <= 0) return true;
  const local = em.slice(0, at);
  const domain = em.slice(at + 1);
  const localDummy = DUMMY_LOCAL_PART.test(local) || /^x+$/i.test(local);
  const domainDummy = DUMMY_EMAIL_DOMAINS.test(domain);
  if (localDummy && domainDummy) return true;
  if (domain === "xxx.com" && localDummy) return true;
  const facility = process.env.FACILITY_CONTACT_EMAIL?.trim();
  if (facility && normalizeEmail(facility) === em) return true;
  return false;
}

export function usableNormalizedEmail(
  email: string | null | undefined,
): string | null {
  if (!email?.trim() || isPlaceholderEmail(email)) return null;
  return normalizeEmail(email);
}

export function usableNormalizedPhone(
  phone: string | null | undefined,
): string | null {
  if (!phone?.trim() || isPlaceholderPhone(phone)) return null;
  const n = normalizePhone(phone);
  return n || null;
}

export function contactsOverlapOnUsableFields(
  aEmail: string | null | undefined,
  aPhone: string | null | undefined,
  bEmail: string | null | undefined,
  bPhone: string | null | undefined,
): boolean {
  const emA = usableNormalizedEmail(aEmail);
  const emB = usableNormalizedEmail(bEmail);
  if (emA && emB && emA === emB) return true;
  const phA = usableNormalizedPhone(aPhone);
  const phB = usableNormalizedPhone(bPhone);
  if (phA && phB && phA === phB) return true;
  return false;
}

export function isPlaceholderPhone(phone: string | null | undefined): boolean {
  const raw = phone?.trim();
  if (!raw) return true;
  const digits = digitsOnly(normalizePhone(raw) || raw);
  if (!digits) return true;
  if (isSequentialOrRepeatedDigits(digits)) return true;
  const facility = process.env.FACILITY_CONTACT_PHONE?.trim();
  if (facility) {
    const fd = digitsOnly(normalizePhone(facility) || facility);
    if (fd && fd === digits) return true;
  }
  return false;
}

export function hasUsableContactPair(
  email: string | null | undefined,
  phone: string | null | undefined,
): boolean {
  const emOk = email?.trim() && !isPlaceholderEmail(email);
  const phOk = phone?.trim() && !isPlaceholderPhone(phone);
  return Boolean(emOk || phOk);
}