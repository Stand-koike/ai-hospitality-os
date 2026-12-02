import { isAuthBypassed } from "./config";
import { normalizeStaffDisplayName } from "./staff-name-normalize";

const FORBIDDEN_LABELS = new Set([
  "スタッフ",
  "（未入力）",
  "(未入力)",
  "未入力",
]);

export function isUsableStaffDisplayName(name: string | undefined | null): boolean {
  const nf = normalizeStaffDisplayName(name ?? "");
  if (nf.length < 1) return false;
  if (isAuthBypassed() && nf === "検証用スタッフ") return true;
  if (FORBIDDEN_LABELS.has(nf)) return false;
  if (/^[（(]未入力[）)]$/.test(nf) || nf === "未入力") return false;
  return true;
}

export function assertUsableStaffDisplayName(name: string | undefined | null): string {
  const s = name?.trim() ?? "";
  if (!isUsableStaffDisplayName(s)) {
    throw new Error("named_staff_required");
  }
  return s;
}