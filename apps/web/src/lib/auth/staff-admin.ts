/** STAFF_ADMIN_NAMES 共通パース（NFKC・`,` `、` `，` 区切り。空白は区切りにしない） */
export function parseStaffAdminNames(): string[] {
  const raw = process.env.STAFF_ADMIN_NAMES?.trim();
  if (!raw) return [];
  return raw
    .normalize("NFKC")
    .split(/[,、，]+/u)
    .map((s) => s.trim())
    .filter(Boolean);
}

export function isStaffAdmin(displayName: string): boolean {
  const actor = displayName.trim().normalize("NFKC");
  return parseStaffAdminNames().some(
    (n) => n.normalize("NFKC") === actor,
  );
}