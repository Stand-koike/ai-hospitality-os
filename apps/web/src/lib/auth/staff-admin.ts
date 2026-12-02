export function isStaffAdmin(displayName: string): boolean {
  const raw = process.env.STAFF_ADMIN_NAMES?.trim();
  if (!raw) return false;
  const names = raw.split(/[,、]/).map((s) => s.trim()).filter(Boolean);
  return names.includes(displayName.trim());
}