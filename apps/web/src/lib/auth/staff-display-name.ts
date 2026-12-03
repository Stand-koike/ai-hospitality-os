import { isAuthBypassed } from "./config";
import { normalizeStaffDisplayName } from "./staff-name-normalize";
import { isSubstantivePersonName } from "@/lib/resolution/person-name";

function stripInvisibleDisplayChars(name: string): string {
  return name
    .replace(/[\u3164\u2800]/gu, "")
    .normalize("NFKC")
    .replace(/\p{Cf}/gu, "")
    .replace(/[\u1160\uFFA0]/gu, "")
    .replace(/[\s\u3000]/gu, "");
}

function normalizeForBanCheck(name: string): string {
  return stripInvisibleDisplayChars(name)
    .replace(/[（()）\[\]［］【】]/gu, "")
    .replace(/\d+$/u, "")
    .toLowerCase();
}

const FORBIDDEN_CANONICAL = new Set([
  "スタッフ",
  "staff",
  "system",
  "検証用スタッフ",
  "未入力",
  "(未入力)",
  "（未入力）",
  "未設定",
  "匿名",
  "null",
  "undefined",
]);

function hasVisibleLetterOrDigit(name: string): boolean {
  const core = stripInvisibleDisplayChars(name)
    .replace(/\p{M}/gu, "")
    .replace(/[\u115F\u034F\uFE0F\u1160\uFFA0\u3164\u2800]/gu, "");
  if (/^[\p{P}\p{S}\u30fc\u3007ー〇○々ゝ〆・\s\u3000]+$/u.test(core)) return false;
  return /[\p{L}\p{N}]/u.test(core);
}

export function isUsableStaffDisplayName(name: string | undefined | null): boolean {
  const raw = (name ?? "").trim();
  if (!raw) return false;
  if (!isSubstantivePersonName(raw)) return false;
  if (!hasVisibleLetterOrDigit(raw)) return false;
  const visible = stripInvisibleDisplayChars(raw);
  if (visible.length < 1) return false;
  const nf = normalizeStaffDisplayName(raw);
  const canon = normalizeForBanCheck(raw);
  if (canon.length < 1) return false;
  if (!isAuthBypassed() && (canon === "検証用スタッフ" || nf === "検証用スタッフ")) {
    return false;
  }
  if (isAuthBypassed() && nf === "検証用スタッフ") return true;
  if (FORBIDDEN_CANONICAL.has(canon)) return false;
  if (FORBIDDEN_CANONICAL.has(normalizeForBanCheck(nf))) return false;
  if (/^(未|未入)/u.test(canon) && canon.includes("入力")) return false;
  return canon.length >= 1;
}

export function assertUsableStaffDisplayName(name: string | undefined | null): string {
  const s = name?.trim() ?? "";
  if (!isUsableStaffDisplayName(s)) {
    throw new Error("named_staff_required");
  }
  return s;
}