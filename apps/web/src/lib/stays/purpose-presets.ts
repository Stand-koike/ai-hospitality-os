export const STAY_PURPOSE_MAX = 80;

export const STAY_PURPOSE_PRESETS = [
  "観光",
  "帰省",
  "記念日",
  "仕事",
  "静養",
  "家族旅行",
  "夫婦旅行",
] as const;

export function normalizeStayPurpose(raw: string): string | null {
  const trimmed = raw.trim().replace(/\s+/g, " ");
  if (!trimmed) return null;
  return trimmed.slice(0, STAY_PURPOSE_MAX);
}
