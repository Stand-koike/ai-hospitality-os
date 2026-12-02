import { cookies } from "next/headers";
import { AUTH_COOKIE_NAME, isAuthBypassed } from "./config";
import { parseSessionToken, type SessionPayload } from "./session-crypto";

export async function getSessionFromCookies(): Promise<SessionPayload | null> {
  const verifyStaff = process.env.VERIFY_SESSION_STAFF?.trim();
  if (verifyStaff) {
    return {
      v: "2",
      exp: Math.floor(Date.now() / 1000) + 3600,
      staffName: verifyStaff,
    };
  }
  if (isAuthBypassed()) {
    return {
      v: "2",
      exp: Math.floor(Date.now() / 1000) + 3600,
      staffName: "検証用スタッフ",
    };
  }
  const jar = await cookies();
  const token = jar.get(AUTH_COOKIE_NAME)?.value;
  return parseSessionToken(token);
}

export function staffLabelFromSession(
  session: SessionPayload | null,
  fallback = "スタッフ",
): string {
  const name = session?.staffName?.trim();
  return name || fallback;
}