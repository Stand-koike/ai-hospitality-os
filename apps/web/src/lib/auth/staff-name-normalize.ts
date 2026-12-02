/** ログイン表示名の正規化（全角英数・半角カナを統一） */
export function normalizeStaffDisplayName(name: string): string {
  return name
    .trim()
    .normalize("NFKC")
    .replace(/[\u200b-\u200f\u2060\uFEFF]/gu, "");
}