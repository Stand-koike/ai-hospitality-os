import { normalizeEmail, normalizePhone } from "./name-normalize";

const DUMMY_EMAIL =
  /^(nomail|no-?mail|placeholder|dummy)@|^test@example\.(com|org|net)$/i;

export function isPlaceholderEmail(email: string | null | undefined): boolean {
  const raw = email?.trim();
  if (!raw) return false;
  const em = normalizeEmail(raw);
  return DUMMY_EMAIL.test(em);
}

export function isPlaceholderPhone(phone: string | null | undefined): boolean {
  const digits = (phone ?? "").replace(/\D/g, "");
  if (!digits) return false;
  if (/^0+$/.test(digits)) return true;
  if (/^(\d)\1{9,}$/.test(digits)) return true;
  if (digits === "00000000000" || digits === "11111111111") return true;
  return false;
}

export function hasUsableContactPair(
  email: string | null | undefined,
  phone: string | null | undefined,
): boolean {
  const em = email?.trim();
  const ph = phone?.trim();
  if (em && !isPlaceholderEmail(em)) return true;
  if (ph && !isPlaceholderPhone(ph)) return true;
  return false;
}