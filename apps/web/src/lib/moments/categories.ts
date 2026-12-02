import type { MomentCategoryId } from "@/db/schema";

export type MomentCategoryDef = {
  id: MomentCategoryId;
  label: string;
  /** Gap nudge target for new guests */
  includeInGapNudges: boolean;
  presets: { key: string; summary: string }[];
};

export const MOMENT_CATEGORIES: MomentCategoryDef[] = [
  {
    id: "food_drink",
    label: "食事・飲み物",
    includeInGapNudges: true,
    presets: [
      { key: "fd_japanese_sake", summary: "日本酒が好き" },
      { key: "fd_no_soba", summary: "そばは苦手" },
      { key: "fd_light_meal", summary: "軽めの食事を好む" },
    ],
  },
  {
    id: "room_bedding",
    label: "部屋・寝具",
    includeInGapNudges: true,
    presets: [
      { key: "rb_cool_room", summary: "部屋は涼しめ希望" },
      { key: "rb_firm_pillow", summary: "枕は硬めが好み" },
      { key: "rb_quiet_room", summary: "静かな部屋を希望" },
    ],
  },
  {
    id: "companions",
    label: "同行・関係",
    includeInGapNudges: true,
    presets: [
      { key: "cp_couple", summary: "夫婦での滞在" },
      { key: "cp_with_child", summary: "お子さま同行" },
      { key: "cp_solo", summary: "お一人での滞在" },
    ],
  },
  {
    id: "trip_purpose",
    label: "目的・記念日",
    includeInGapNudges: true,
    presets: [
      { key: "tp_anniversary", summary: "記念日の旅行" },
      { key: "tp_relax", summary: "休息・リフレッシュ目的" },
      { key: "tp_sightseeing", summary: "観光メイン" },
    ],
  },
  {
    id: "conversation_interests",
    label: "会話・趣味",
    includeInGapNudges: true,
    presets: [
      { key: "ci_local_history", summary: "地域の歴史に興味" },
      { key: "ci_nature", summary: "自然・海が好き" },
      { key: "ci_quiet_talk", summary: "会話は少なめ希望" },
    ],
  },
  {
    id: "avoid_dislikes",
    label: "避けたい・苦手",
    includeInGapNudges: true,
    presets: [
      { key: "av_loud", summary: "大きな声は避けたい" },
      { key: "av_morning_chat", summary: "朝は話しかけないでほしい" },
      { key: "av_pushy_sales", summary: "勧誘的な会話は苦手" },
    ],
  },
  {
    id: "health_allergy",
    label: "アレルギー・安全",
    includeInGapNudges: true,
    presets: [
      { key: "al_soba_severe", summary: "そばアレルギー（重度・接触注意）" },
      { key: "al_shellfish", summary: "甲殻類アレルギー" },
      { key: "al_egg", summary: "卵アレルギー" },
    ],
  },
  {
    id: "service_style",
    label: "接客の好み",
    includeInGapNudges: true,
    presets: [
      { key: "ss_quiet", summary: "静かに過ごしたい" },
      { key: "ss_chatty", summary: "会話多めが好み" },
      { key: "ss_minimal", summary: "必要最小限の接客でよい" },
    ],
  },
  {
    id: "other_notable",
    label: "その他の特記",
    includeInGapNudges: false,
    presets: [
      { key: "on_gift", summary: "お土産を喜んでくれた" },
      { key: "on_repeat_request", summary: "次回も同じ部屋希望" },
    ],
  },
];

export const GAP_TARGET_CATEGORIES = MOMENT_CATEGORIES.filter(
  (c) => c.includeInGapNudges,
);

export function getCategoryDef(id: string): MomentCategoryDef | undefined {
  return MOMENT_CATEGORIES.find((c) => c.id === id);
}

export function isValidCategoryId(id: string): id is MomentCategoryId {
  return MOMENT_CATEGORIES.some((c) => c.id === id);
}