import { AUTH_COOKIE_NAME } from "@/lib/auth/config";
import {
  MAX_AGE_SECONDS,
  createSessionToken,
} from "@/lib/auth/session-crypto";
import { validatePin } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "JSON が不正です" }, { status: 400 });
  }

  const pin =
    typeof body === "object" &&
    body !== null &&
    "pin" in body &&
    typeof (body as { pin: unknown }).pin === "string"
      ? (body as { pin: string }).pin
      : "";

  if (!validatePin(pin)) {
    return Response.json({ error: "PIN が正しくありません" }, { status: 401 });
  }

  const token = await createSessionToken();
  const response = Response.json({ ok: true });
  response.headers.append(
    "Set-Cookie",
    `${AUTH_COOKIE_NAME}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${MAX_AGE_SECONDS}${
      process.env.NODE_ENV === "production" ? "; Secure" : ""
    }`,
  );
  return response;
}