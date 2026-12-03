/** ログイン表示名の正規化（全角英数・半角カナを統一） */
export function normalizeStaffDisplayName(name: string): string {
  return name
    .trim()
    .replace(/[\u3164\u2800]/gu, "")
    .normalize("NFKC")
    .replace(/\p{Cf}/gu, "")
    .replace(/[\u1160\uFFA0]/gu, "");
}