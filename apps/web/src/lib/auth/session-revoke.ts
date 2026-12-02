/** ログアウト済み sid — プロセス再起動でリセット */
const revoked = new Set<string>();

export function revokeSessionSid(sid: string | undefined | null) {
  const id = sid?.trim();
  if (id) revoked.add(id);
}

export function isSessionSidRevoked(sid: string | undefined | null): boolean {
  const id = sid?.trim();
  if (!id) return false;
  return revoked.has(id);
}