import {
  TOP_SECTION_DEFS,
  type TopSectionId,
} from "@/app/top-sections";

/**
 * 「戻る」リンクの行き先を来た場所にそろえるための道具。
 *
 * 規則:
 * - 各画面は、自分を開いた入口を `?from=` で受け取る。
 * - 戻りリンクは from が指す先へ戻し、文言もその行き先に合わせる。
 * - 子画面へ進むときは「自分自身の URL（from を含む）」を from として渡す。
 *   戻る操作は常に1階層ずつ来た道をたどるため、別の場所へ飛んだり堂々巡りにならない。
 * - from はこの施設内のパスだけを許可する（外部 URL は受け付けない）。
 */

export function safeReturnPath(
  value: string | null | undefined,
): string | null {
  if (!value) return null;
  if (!value.startsWith("/") || value.startsWith("//")) return null;
  return value;
}

/** href に from（戻り先）を付けた URL を作る。既存の from は置き換える。 */
export function withReturnPath(href: string, from: string | null): string {
  if (!from) return href;
  const [base, hash] = href.split("#", 2);
  const [path, query] = base.split("?", 2);
  const params = new URLSearchParams(query ?? "");
  params.set("from", from);
  const qs = params.toString();
  return `${path}?${qs}${hash ? `#${hash}` : ""}`;
}

/** その画面自身の URL（from を含む）。子画面へ渡す戻り先に使う。 */
export function selfPath(pathname: string, from: string | null): string {
  return withReturnPath(pathname, from);
}

function sectionTitleOf(from: string): string {
  const qIndex = from.indexOf("?");
  const params = new URLSearchParams(qIndex < 0 ? "" : from.slice(qIndex + 1));
  const section = params.get("section") as TopSectionId | null;
  if (!section) return "今日のブリーフ";
  return TOP_SECTION_DEFS.find((d) => d.id === section)?.title ?? "今日のブリーフ";
}

/**
 * from が指す先に合わせた戻りリンクの文言。
 * from が無い・判定できないときは fallback を返す。
 */
export function returnLinkLabel(
  from: string | null,
  fallback: string,
): string {
  if (!from) return fallback;
  const path = from.split(/[?#]/, 1)[0];
  if (path === "/" || path === "") {
    const title = sectionTitleOf(from);
    return title ? `← ${title}に戻る` : fallback;
  }
  if (path === "/resolution") return "← 未解決一覧に戻る";
  if (path === "/guests") return "← お客様一覧に戻る";
  if (path === "/in-house") return "← 館内のお客様に戻る";
  if (/^\/guests\/[^/]+$/.test(path)) return "← お客様情報に戻る";
  return fallback;
}
