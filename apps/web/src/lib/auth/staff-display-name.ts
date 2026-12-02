import { isAuthBypassed } from "./config";
import { normalizeStaffDisplayName } from "./staff-name-normalize";

const FORBIDDEN_LABELS = new Set([
  "スタッフ",
  "（未入力）",
  "未入力",
]);

export function isUsableStaffDisplayName(name: string | undefined | null): boolean {
  const s = normalizeStaffDisplayName(name ?? "");
  if (s.length < 1) return false;
  if (isAuthBypassed() && s === "検証用スタッフ") return true;
  if (FORBIDDEN_LABELS.has(s)) return false;
  if (/^（未入力）$/.test(s)) return false;
  return true;
}

export function assertUsableStaffDisplayName(name: string | undefined | null): string {
  const s = name?.trim() ?? "";
  if (!isUsableStaffDisplayName(s)) {
    throw new Error("named_staff_required");
  }
  return s;
}