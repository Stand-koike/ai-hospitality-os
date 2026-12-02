import { seasonLabelForCheckIn } from "./season";

export type SeasonalRuleHit = {
  ruleId: string;
  label: string;
  excerpt: string;
};

const SHIMODA_EVENTS: { months: number[]; ruleId: string; label: string }[] = [
  {
    months: [1, 2, 12],
    ruleId: "shimoda-new-year-izu",
    label: "正月・年末",
  },
  {
    months: [4, 5],
    ruleId: "shimoda-golden-week",
    label: "GW・花の時期",
  },
  {
    months: [7, 8],
    ruleId: "shimoda-summer-sea",
    label: "海水浴・夏祭り",
  },
  {
    months: [10, 11],
    ruleId: "shimoda-autumn-coast",
    label: "秋の海岸散策",
  },
];

/** Deterministic seasonal context for Shimoda / Izu (month-based). */
export function getSeasonalContext(checkInDate: string): {
  seasonLabel: string;
  rules: SeasonalRuleHit[];
} {
  const month = Number(checkInDate.slice(5, 7));
  const seasonLabel = seasonLabelForCheckIn(checkInDate);
  const rules: SeasonalRuleHit[] = [];

  for (const e of SHIMODA_EVENTS) {
    if (e.months.includes(month)) {
      rules.push({
        ruleId: e.ruleId,
        label: e.label,
        excerpt: `${seasonLabel}（下田・伊豆）— ${e.label}の時期です。`,
      });
    }
  }

  if (rules.length === 0) {
    rules.push({
      ruleId: "shimoda-general",
      label: "季節",
      excerpt: `${seasonLabel}（下田・伊豆での滞在）。`,
    });
  }

  return { seasonLabel, rules };
}