import { cookies } from "next/headers";
import { AUTH_COOKIE_NAME, isAuthBypassed } from "./config";
import { parseSessionToken, type SessionPayload } from "./session-crypto";

export async function getSessionFromCookies(): Promise<SessionPayload | null> {
  if (isAuthBypassed()) {
    const eightHoursMs = 8 * 60 * 60 * 1000;
    return {
      v: "2",
      exp: Math.floor(Date.now() / 1000) + 3600,
      staffName: "検証用スタッフ",
      shiftStartedAt: new Date(Date.now() - eightHoursMs).toISOString(),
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