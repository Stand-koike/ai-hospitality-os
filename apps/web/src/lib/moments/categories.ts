import type { MomentCategoryId } from "@/db/schema";

export type MomentCategoryDef = {
  id: MomentCategoryId;
  label: string;
  includeInGapNudges: boolean;
  presets: { key: string; summary: string }[];
};

export const MOMENT_CATEGORIES: MomentCategoryDef[] = [
  {
    id: "caution",
    label: "注意・NG",
    includeInGapNudges: true,
    presets: [
      { key: "cau_noise", summary: "大きな声・騒音が苦手" },
      { key: "cau_stairs", summary: "階段・段差が苦手" },
      { key: "cau_pet", summary: "ペット・動物アレルギー" },
      { key: "cau_scent", summary: "煙・香り・匂いに弱い" },
      { key: "cau_contact", summary: "過度な接触を避けたい" },
      { key: "cau_photo", summary: "撮影・SNS掲載を控えてほしい" },
    ],
  },
  {
    id: "favorite",
    label: "好きなもの",
    includeInGapNudges: true,
    presets: [
      { key: "fav_sake", summary: "日本酒が好き" },
      { key: "fav_coffee", summary: "朝のコーヒーを好む" },
      { key: "fav_seafood", summary: "海の幸が好み" },
    ],
  },
  {
    id: "memory",
    label: "思い出",
    includeInGapNudges: true,
    presets: [
      { key: "mem_honeymoon", summary: "新婚旅行で来館した" },
      { key: "mem_family", summary: "家族での思い出あり" },
      { key: "mem_quiet", summary: "静かな時間を過ごしたい" },
    ],
  },
  {
    id: "place",
    label: "場所",
    includeInGapNudges: true,
    presets: [
      { key: "plc_ocean_view", summary: "海の見える部屋希望" },
      { key: "plc_quiet", summary: "離れの部屋が好み" },
      { key: "plc_garden", summary: "庭を眺めたい" },
    ],
  },
  {
    id: "anniversary",
    label: "記念日",
    includeInGapNudges: true,
    presets: [
      { key: "ann_wedding", summary: "結婚記念日" },
      { key: "ann_birthday", summary: "誕生日旅行" },
      { key: "ann_other", summary: "その他の記念日" },
    ],
  },
  {
    id: "other",
    label: "その他",
    includeInGapNudges: false,
    presets: [
      { key: "oth_gift", summary: "お土産を喜んでくれた" },
      { key: "oth_repeat_room", summary: "次回も同じ部屋希望" },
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