import { normalizeEmail, normalizePhone } from "./name-normalize";

const DUMMY_LOCAL_PART =
  /^(none|noemail|nomail|no-mail|test|xxx|dummy|placeholder|null)$/i;

function digitsOnly(phone: string): string {
  return phone.replace(/\D/g, "");
}

/** 090-0000-0000, 012-345-6789, 0000000000 など */
export function isSequentialOrRepeatedDigits(digits: string): boolean {
  if (digits.length < 8) return false;
  if (/^0+$/.test(digits)) return true;
  if (/^(\d)\1+$/.test(digits)) return true;
  if (/^0123456789|1234567890|9876543210/.test(digits)) return true;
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
  if (DUMMY_LOCAL_PART.test(local)) return true;
  if (/^x+$/i.test(local)) return true;
  if (domain === "xxx.com" || domain === "example.invalid") return true;
  const facility = process.env.FACILITY_CONTACT_EMAIL?.trim();
  if (facility && normalizeEmail(facility) === em) return true;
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