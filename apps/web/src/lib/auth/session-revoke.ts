import { getSqlite } from "@/db/client";

export function revokeSessionSid(sid: string | undefined | null) {
  const id = sid?.trim();
  if (!id) return;
  getSqlite()
    .prepare(
      "INSERT OR REPLACE INTO revoked_session_sids (sid, revoked_at) VALUES (?, ?)",
    )
    .run(id, new Date().toISOString());
}

export function isSessionSidRevoked(sid: string | undefined | null): boolean {
  const id = sid?.trim();
  if (!id) return false;
  const row = getSqlite()
    .prepare("SELECT sid FROM revoked_session_sids WHERE sid = ?")
    .get(id) as { sid: string } | undefined;
  return Boolean(row);
}