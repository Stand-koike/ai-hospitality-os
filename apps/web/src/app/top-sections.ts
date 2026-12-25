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
  | "todays-inn"
  | "todays-out"
  | "stay-now"
  | "guest-list"
  | "reservation";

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
    id: "todays-inn",
    navLabel: "today's Inn",
    title: "today's Inn（本日の到着）",
    pillClassName: "bg-sky-100",
  },
  {
    id: "todays-out",
    navLabel: "today's Out",
    title: "today's Out（本日の出発）",
    pillClassName: "bg-teal-100",
  },
  {
    id: "stay-now",
    navLabel: "Stay Now",
    title: "Stay Now（滞在中）",
    pillClassName: "bg-emerald-100",
    openHref: "/in-house",
    openLabel: "館内のお客様を開く",
  },
  {
    id: "guest-list",
    navLabel: "Gestリスト",
    title: "Gestリスト",
    pillClassName: "bg-violet-100",
    openHref: "/guests",
    openLabel: "お客様一覧を開く",
  },
  {
    id: "reservation",
    navLabel: "Reservation",
    title: "Reservation（予約）",
    pillClassName: "bg-amber-100",
  },
];

export const DEFAULT_TOP_SECTION_ID: TopSectionId = "todays-inn";

export function isTopSectionId(
  value: string | null | undefined,
): value is TopSectionId {
  return TOP_SECTION_DEFS.some((def) => def.id === value);
}

export function topSectionDef(id: TopSectionId): TopSectionDef {
  return TOP_SECTION_DEFS.find((def) => def.id === id) ?? TOP_SECTION_DEFS[0];
}
