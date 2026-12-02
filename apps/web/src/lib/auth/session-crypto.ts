import { AUTH_COOKIE_NAME, getAuthSecret } from "./config";
import { isSessionSidRevoked } from "./session-revoke";

export { AUTH_COOKIE_NAME };

function toBase64Url(buffer: ArrayBuffer | Uint8Array): string {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/u, "");
}

function fromBase64Url(value: string): Uint8Array {
  const base64 = value.replace(/-/g, "+").replace(/_/g, "/");
  const padded = base64 + "=".repeat((4 - (base64.length % 4)) % 4);
  const binary = atob(padded);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i);
  return out;
}

async function importHmacKey(secret: string): Promise<CryptoKey> {
  const enc = new TextEncoder();
  return crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"],
  );
}

async function signPayload(body: string): Promise<string> {
  const key = await importHmacKey(getAuthSecret());
  const enc = new TextEncoder();
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(body));
  return toBase64Url(sig);
}

export type SessionPayload = {
  v: string;
  exp: number;
  staffName?: string;
  shiftStartedAt?: string;
  /** セッション固定 ID（同一表示名の別端末と区別） */
  sid?: string;
};

export async function createSessionToken(
  options?: {
    now?: number;
    staffName?: string;
    shiftStartedAt?: string;
    sid?: string;
  },
): Promise<string> {
  const now = options?.now ?? Math.floor(Date.now() / 1000);
  const MAX_AGE_SECONDS = 60 * 60 * 24 * 14;
  const payload: SessionPayload = {
    v: "2",
    exp: now + MAX_AGE_SECONDS,
    staffName: options?.staffName?.trim() || undefined,
    shiftStartedAt: options?.shiftStartedAt,
    sid: options?.sid ?? crypto.randomUUID().replace(/-/g, ""),
  };
  const body = toBase64Url(new TextEncoder().encode(JSON.stringify(payload)));
  const mac = await signPayload(body);
  return `${body}.${mac}`;
}

export async function parseSessionToken(
  token: string | undefined | null,
): Promise<SessionPayload | null> {
  if (!token) return null;
  const dot = token.lastIndexOf(".");
  if (dot <= 0) return null;
  const body = token.slice(0, dot);
  const mac = token.slice(dot + 1);
  try {
    const key = await importHmacKey(getAuthSecret());
    const enc = new TextEncoder();
    const sigBytes = new Uint8Array(fromBase64Url(mac));
    const ok = await crypto.subtle.verify(
      "HMAC",
      key,
      sigBytes,
      enc.encode(body),
    );
    if (!ok) return null;
    const json = new TextDecoder().decode(fromBase64Url(body));
    const payload = JSON.parse(json) as SessionPayload;
    if (payload.v !== "1" && payload.v !== "2") return null;
    const now = Math.floor(Date.now() / 1000);
    if (payload.exp <= now) return null;
    if (payload.sid && isSessionSidRevoked(payload.sid)) return null;
    return payload;
  } catch {
    return null;
  }
}

export async function verifySessionToken(
  token: string | undefined | null,
): Promise<boolean> {
  return (await parseSessionToken(token)) !== null;
}

export const MAX_AGE_SECONDS = 60 * 60 * 24 * 14;