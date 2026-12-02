/** 安全キーワード照合用の文面正規化 */
export function normalizeSafetyText(summary: string): string {
  let s = summary.trim().normalize("NFKC");
  s = s.replace(/[\u30a1-\u30f6]/g, (c) =>
    String.fromCharCode(c.charCodeAt(0) - 0x60),
  );
  return s.toLowerCase();
}