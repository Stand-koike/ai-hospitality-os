import Link from "next/link";
import type { BriefRow, TodaysBrief } from "@/lib/brief/today";
import { formatFacilityDateTime } from "@/lib/time/format-facility";
import { matchReasonLabel } from "@/lib/recognition/match-reasons";
import { BriefNoteLine } from "./brief-note-line";

function BriefList({
  title,
  rows,
  emptyMessage,
}: {
  title: string;
  rows: BriefRow[];
  emptyMessage: string;
}) {
  return (
    <section className="rounded-xl border border-zinc-200 bg-white">
      <h2 className="border-b border-zinc-100 px-4 py-3 font-medium">{title}</h2>
      {rows.length === 0 ? (
        <p className="px-4 py-6 text-sm text-zinc-500">{emptyMessage}</p>
      ) : (
        <ul className="divide-y divide-zinc-100">
          {rows.map((row) => (
            <li key={row.reservationId} className="px-4 py-3 text-sm">
              <div className="flex flex-wrap items-center gap-2">
                <Link
                  href={row.primaryHref}
                  className="font-medium text-blue-800 hover:underline"
                >
                  {row.displayName}
                </Link>
                {row.proxyLine && (
                  <span className="text-xs text-zinc-600">{row.proxyLine}</span>
                )}
                {row.guestResolutionStatus === "unresolved" && (
                  <span className="rounded bg-amber-100 px-1.5 py-0.5 text-xs text-amber-900">
                    紐付け待ち
                  </span>
                )}
                {row.isRepeatGuest && (
                  <span className="rounded bg-sky-100 px-1.5 py-0.5 text-xs text-sky-900">
                    再予約
                  </span>
                )}
                {row.profileGapCount > 0 && (
                  <span className="rounded bg-violet-100 px-1.5 py-0.5 text-xs text-violet-900">
                    未記録 {row.profileGapCount}
                  </span>
                )}
                {row.repeatPrepAvailable && (
                  <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-xs text-emerald-900">
                    リピート準備
                  </span>
                )}
                {row.unlinkReviewCount > 0 && row.guestId && (
                  <Link
                    href={`/guests/${row.guestId}`}
                    className="rounded bg-amber-200 px-1.5 py-0.5 text-xs font-medium text-amber-950"
                  >
                    解除後レビュー {row.unlinkReviewCount}
                  </Link>
                )}
                {row.allergyUnconfirmed && row.guestId && (
                  <Link
                    href={`/guests/${row.guestId}#guest-allergies`}
                    className="rounded bg-violet-200 px-1.5 py-0.5 text-xs font-medium text-violet-950"
                  >
                    アレルギー未確認
                  </Link>
                )}
                {row.allergyMigrationPendingCount > 0 && row.guestId && (
                  <Link
                    href={`/guests/${row.guestId}#guest-allergies`}
                    className="rounded bg-orange-200 px-1.5 py-0.5 text-xs font-medium text-orange-950"
                  >
                    移し替え待ち {row.allergyMigrationPendingCount}
                  </Link>
                )}
              </div>
              <p className="mt-1 text-xs text-zinc-500">
                {row.checkInDate} – {row.checkOutDate}
                {row.roomLabel ? ` · ${row.roomLabel}` : ""}
                {row.source ? ` · ${row.source}` : ""}
              </p>
              {row.notes && (
                <BriefNoteLine notes={row.notes} hasSafetyNote={row.hasSafetyNote} />
              )}
              {row.safetyLines.length > 0 && (
                <ul className="mt-1 space-y-0.5 text-xs text-red-900">
                  {row.safetyLines.map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ul>
              )}
              {row.guestId && (
                <span className="mt-1 flex flex-wrap gap-2 text-xs">
                  <Link
                    href={`/guests/${row.guestId}`}
                    className="text-blue-700 underline"
                  >
                    お客様情報
                  </Link>
                  <Link
                    href={`/guests/${row.guestId}/capture`}
                    className="text-violet-800 underline"
                  >
                    クイック記録
                  </Link>
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function BriefSections({
  brief,
  unreadCount = 0,
}: {
  brief: TodaysBrief;
  unreadCount?: number;
}) {
  return (
    <div className="flex flex-col gap-6">
      {brief.allergyMigrationPendingTotal > 0 && (
        <p className="text-sm text-orange-950">
          移し替え待ち 合計{" "}
          <strong>{brief.allergyMigrationPendingTotal}</strong> 件
        </p>
      )}
      {brief.unlinkReviewGuests.length > 0 && (
        <p className="rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-950">
          紐付け解除後の要確認:{" "}
          {brief.unlinkReviewGuests.map((g, i) => (
            <span key={g.guestId}>
              {i > 0 ? "、" : ""}
              <Link
                href={`/guests/${g.guestId}`}
                className="font-medium underline"
              >
                {g.displayName}（{g.count}件）
              </Link>
            </span>
          ))}
        </p>
      )}
      {brief.pendingHandoffs.length > 0 && (
        <section className="rounded-xl border border-red-200 bg-red-50/50">
          <h2 className="border-b border-red-100 px-4 py-3 font-medium text-red-950">
            申し送り（要対応 · {brief.pendingHandoffs.length}）
          </h2>
          <ul className="divide-y divide-red-100">
            {brief.pendingHandoffs.map((h) => (
              <li key={h.noteId} className="px-4 py-3 text-sm">
                <Link
                  href={`/guests/${h.guestId}`}
                  className="font-medium text-blue-800 underline"
                >
                  {h.guestName}
                </Link>
                {h.roomLabel && (
                  <span className="ml-2 text-xs text-zinc-600">
                    {h.roomLabel}
                  </span>
                )}
                <p className="mt-1 text-zinc-800">{h.body}</p>
                <p className="mt-1 text-xs text-zinc-500">
                  {formatFacilityDateTime(h.recordedAt)} · {h.createdBy}
                </p>
              </li>
            ))}
          </ul>
        </section>
      )}
      {brief.unresolvedCount > 0 && (
        <p className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          お客様の紐付け待ち: <strong>{brief.unresolvedCount}</strong> 件 —{" "}
          <Link href="/resolution" className="font-medium underline">
            同一人物の確認
          </Link>
        </p>
      )}
      {(brief.recognitionMetrics.repeatTotal > 0 ||
        brief.recognitionMetrics.prepTotal > 0) && (
        <div className="rounded-lg border border-sky-100 bg-sky-50 px-4 py-3 text-sm text-sky-950">
          <details className="text-xs text-sky-800">
            <summary>リピーター認識の数え方</summary>
            <p className="mt-1">
              分子＝過去滞在のあるお客様への正しい紐付け組数。分母＝本日到着で過去滞在候補がある組数（新規作成・別の方は含めません）。
            </p>
          </details>
          <p className="mt-1">
            リピーター認識済み{" "}
            <strong>
              {brief.recognitionMetrics.repeatRecognized}/
              {brief.recognitionMetrics.repeatTotal}
            </strong>
            （組） · 確認処理済み{" "}
            <strong>{brief.recognitionMetrics.confirmProcessed}</strong> 組
            {brief.recognitionMetrics.prepTotal > 0 && (
              <>
                {" "}
                · 準備完了{" "}
                <strong>
                  {brief.recognitionMetrics.prepDone}/
                  {brief.recognitionMetrics.prepTotal}
                </strong>
                （組）
              </>
            )}
          </p>
          {brief.recognitionMetrics.confirmPendingNames.length > 0 && (
            <p className="mt-1 text-xs">
              確認待ち: {brief.recognitionMetrics.confirmPendingNames.join("、")}
            </p>
          )}
          {brief.recognitionMetrics.prepRemainingNames.length > 0 && (
            <p className="mt-1 text-xs">
              準備残り: {brief.recognitionMetrics.prepRemainingNames.join("、")}
            </p>
          )}
          {brief.recognitionMetrics.differentMarkedNames.length > 0 && (
            <p className="mt-1 text-xs text-zinc-600">
              別の方として記録:{" "}
              {brief.recognitionMetrics.differentMarkedNames.join("、")}
            </p>
          )}
        </div>
      )}
      {brief.pendingRepeatMatches.length > 0 && (
        <section className="rounded-xl border border-sky-200 bg-white">
          <h2 className="border-b border-sky-100 px-4 py-3 text-sm font-medium">
            リピート候補（要確認 {brief.pendingRepeatMatches.length}）
          </h2>
          <ul className="divide-y divide-sky-50">
            {brief.pendingRepeatMatches.map((m) => (
              <li key={m.reservationId} className="px-4 py-3 text-sm">
                <Link
                  href={`/resolution/${m.reservationId}`}
                  className="font-medium text-blue-800 underline"
                >
                  {m.bookerName}
                </Link>
                <span className="text-xs text-zinc-500"> · 到着 {m.checkInDate}</span>
                {m.deferredRecently && (
                  <span className="ml-2 rounded bg-zinc-200 px-1.5 py-0.5 text-xs text-zinc-800">
                    あとで（保留）
                  </span>
                )}
                <p className="mt-1 text-zinc-800">
                  前回いらした　{m.candidateName}様かもしれません
                </p>
                <p className="text-xs text-zinc-500">
                  {m.reasons.map(matchReasonLabel).join(" · ")}
                </p>
              </li>
            ))}
          </ul>
        </section>
      )}
      {brief.inHouseCount > 0 && (
        <p className="text-sm text-zinc-600">
          館内滞在: <strong>{brief.inHouseCount}</strong> 組 —{" "}
          <Link href="/in-house" className="font-medium text-blue-800 underline">
            館内一覧
          </Link>
          {unreadCount > 0 && (
            <>
              {" · "}
              <Link href="/unread" className="font-medium text-blue-800 underline">
                未読 {unreadCount}
              </Link>
            </>
          )}
        </p>
      )}
      <BriefList
        title={`到着（${brief.arrivals.length}）`}
        rows={brief.arrivals}
        emptyMessage="本日の到着はありません。"
      />
      <BriefList
        title={`出発（${brief.departures.length}）`}
        rows={brief.departures}
        emptyMessage="本日の出発はありません。"
      />
      {brief.arrivals.length === 0 && brief.departures.length === 0 && (
        <p className="text-center text-sm text-zinc-600">
          <Link href="/import" className="underline">予約を取り込む</Link>
        </p>
      )}
    </div>
  );
}
