import { AUTH_COOKIE_NAME } from "./config";
import { MAX_AGE_SECONDS, createSessionToken } from "./session-crypto";
import type { SessionPayload } from "./session-crypto";

export async function appendSessionCookie(
  response: Response,
  session: Omit<SessionPayload, "v" | "exp"> & { staffName?: string },
): Promise<Response> {
  const token = await createSessionToken({
    staffName: session.staffName,
    shiftStartedAt: session.shiftStartedAt,
  });
  response.headers.append(
    "Set-Cookie",
    `${AUTH_COOKIE_NAME}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${MAX_AGE_SECONDS}${
      process.env.NODE_ENV === "production" ? "; Secure" : ""
    }`,
  );
  return response;
}