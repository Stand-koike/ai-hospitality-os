import { timingSafeEqual } from "node:crypto";

export {
  createSessionToken,
  verifySessionToken,
  MAX_AGE_SECONDS,
} from "./session-crypto";

export function validatePin(pin: string): boolean {
  const expected = process.env.STAFF_ACCESS_PIN?.trim() ?? "";
  if (!expected) {
    if (
      process.env.NODE_ENV === "development" ||
      process.env.NODE_ENV === "test"
    ) {
      return pin === "dev-pin";
    }
    return false;
  }
  const a = Buffer.from(pin);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}