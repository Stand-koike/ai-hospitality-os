import Link from "next/link";
import type { GuestSearchResult } from "@/lib/guests/search";
import { withReturnPath } from "@/lib/return-path";

/**
 * Gestリストの検索欄と結果。
 * 検索は記録された言葉との文字列一致のみ。当たった記録は結果に添えるが、
 * 検索したことでメモを赤枠や別の注意一覧へ移すことはしない。
 */
export function GuestSearch({
  results,
  query,
  formAction,
  hiddenSection,
  returnTo,
}: {
  results: GuestSearchResult[];
  query: string;
  formAction: string;
  hiddenSection?: string;
  /** お客様画面から戻る先（トップの現在地） */
  returnTo?: string | null;
}) {
  return (
    <div>
      <form method="get" action={formAction} className="flex gap-2">
        {hiddenSection && (
          <input type="hidden" name="section" value={hiddenSection} />
        )}
        <input
          type="search"
          name="q"
          defaultValue={query}
          placeholder="名前・電話・メール・滞在日・部屋・目的・記録の言葉で探す"
          aria-label="お客様を検索"
          className="min-h-11 flex-1 rounded-md border border-zinc-300 bg-white px-3 text-sm"
        />
        <button
          type="submit"
          className="min-h-11 rounded-md bg-zinc-900 px-4 text-sm font-medium text-white"
        >
          探す
        </button>
      </form>
      <p className="mt-2 text-xs text-zinc-500">
        記録に書かれた言葉で探します。同行の方、滞在目的、予約メモ、記録カテゴリ、時系列メモも対象です。
      </p>

      {query.trim() && (
        <p className="mt-3 text-sm text-zinc-600">
          「{query.trim()}」の結果: {results.length} 名
        </p>
      )}

      {results.length === 0 ? (
        <p className="mt-4 text-sm text-zinc-500">
          {query.trim()
            ? "当たるお客様はいません。記録された言葉を変えて探してください。"
            : "まだ登録がありません。"}
        </p>
      ) : (
        <ul className="mt-4 divide-y divide-zinc-100 rounded-xl border border-zinc-200 bg-white">
          {results.map((g) => (
            <li key={g.id} className="px-4 py-3">
              <Link
                href={withReturnPath(`/guests/${g.id}`, returnTo ?? null)}
                className="font-medium text-blue-800 hover:underline"
              >
                {g.displayName}
              </Link>
              <p className="mt-1 text-xs text-zinc-500">
                予約 {g.linkedReservationCount} · 完了滞在 {g.completedStayCount}
                {g.contactEmail ? ` · ${g.contactEmail}` : ""}
                {g.contactPhone ? ` · ${g.contactPhone}` : ""}
              </p>
              {g.hits.length > 0 && (
                <ul className="mt-2 space-y-1 text-xs text-zinc-700">
                  {g.hits.map((hit, i) => (
                    <li key={`${hit.label}-${i}`}>
                      <span className="font-medium text-zinc-500">
                        {hit.label}:{" "}
                      </span>
                      {hit.text}
                    </li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
