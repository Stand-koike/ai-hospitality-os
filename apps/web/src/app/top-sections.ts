/**
 * トップ画面のセクション定義（単一の定義場所）。
 *
 * セクションを追加するときは:
 * 1. ここに定義を1件追加する（id / 一覧ラベル / 見出し / 選択ピルの色）。
 * 2. `top-shell.tsx` の `sectionMeta` に状態行と要対応ドットを追加する。
 * 3. `top-shell.tsx` の `renderSectionContent` に表示内容を追加する。
 * URL は `?section=<id>` になるため、追加したセクションもそのまま
 * リロード・戻るボタンに対応する。
 */
export type TopSectionId =
  | "today"
  | "repeat"
  | "in-house"
  | "resolution"
  | "guests"
  | "import";

export type TopSectionDef = {
  id: TopSectionId;
  /** 右端リストの表示名 */
  navLabel: string;
  /** 左カードの見出し */
  title: string;
  /** 選択中ピルの背景色 */
  pillClassName: string;
  /** 一覧ページなど、専用画面がある場合の遷移先 */
  openHref?: string;
  openLabel?: string;
};

export const TOP_SECTION_DEFS: TopSectionDef[] = [
  {
    id: "today",
    navLabel: "今日",
    title: "今日のブリーフ",
    pillClassName: "bg-sky-100",
  },
  {
    id: "repeat",
    navLabel: "リピーター",
    title: "リピーター到着",
    pillClassName: "bg-teal-100",
  },
  {
    id: "in-house",
    navLabel: "館内",
    title: "館内のお客様",
    pillClassName: "bg-emerald-100",
    openHref: "/in-house",
    openLabel: "館内のお客様を開く",
  },
  {
    id: "resolution",
    navLabel: "同一人物の確認",
    title: "同一人物の確認",
    pillClassName: "bg-amber-100",
    openHref: "/resolution",
    openLabel: "同一人物の確認を開く",
  },
  {
    id: "guests",
    navLabel: "お客様一覧",
    title: "お客様一覧",
    pillClassName: "bg-violet-100",
    openHref: "/guests",
    openLabel: "お客様一覧を開く",
  },
  {
    id: "import",
    navLabel: "取り込み",
    title: "取り込み",
    pillClassName: "bg-zinc-200",
    openHref: "/import",
    openLabel: "取り込みを開く",
  },
];

export const DEFAULT_TOP_SECTION_ID: TopSectionId = "today";

export function isTopSectionId(
  value: string | null | undefined,
): value is TopSectionId {
  return TOP_SECTION_DEFS.some((def) => def.id === value);
}

export function topSectionDef(id: TopSectionId): TopSectionDef {
  return TOP_SECTION_DEFS.find((def) => def.id === id) ?? TOP_SECTION_DEFS[0];
}
