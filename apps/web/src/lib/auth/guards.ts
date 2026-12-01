import { cookies } from "next/headers";
import { AUTH_COOKIE_NAME, verifySessionToken } from "./session-crypto";

export async function isAuthenticatedFromCookies(
  cookieStore: Awaited<ReturnType<typeof cookies>>,
): Promise<boolean> {
  const token = cookieStore.get(AUTH_COOKIE_NAME)?.value;
  return verifySessionToken(token);
}

export async function requireAuth(): Promise<boolean> {
  const store = await cookies();
  return isAuthenticatedFromCookies(store);
}