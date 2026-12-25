import Link from "next/link";
import type { BriefRow, TodaysBrief } from "@/lib/brief/today";
import { matchReasonLabel } from "@/lib/recognition/match-reasons";
import { BriefNoteLine } from "./brief-note-line";

export function BriefList({
  title,
  rows,
  emptyMessage,
  emphasizeRepeats,
}: {
  title: string;
  rows: BriefRow[];
  emptyMessage: string;
  emphasizeRepeats?: boolean;
}) {
  return (
    <section
      className={
        emphasizeRepeats
          ? "rounded-xl border-2 border-sky-700 bg-sky-50"
          : "rounded-xl border border-zinc-200 bg-white"
      }
    >
      <h2
        className={
          emphasizeRepeats
            ? "border-b border-sky-200 px-4 py-3 font-semibold text-sky-950"
            : "border-b border-zinc-100 px-4 py-3 font-medium"
        }
      >
        {title}
      </h2>
      {rows.length === 0 ? (
        <p className="px-4 py-6 text-sm text-zinc-500">{emptyMessage}</p>
      ) : (
        <ul className="divide-y divide-zinc-100">
          {rows.map((row) => (
            <BriefRowItem
              key={row.reservationId}
              row={row}
              emphasizeRepeat={emphasizeRepeats && row.isRepeatGuest}
            />
          ))}
        </ul>
      )}
    </section>
  );
}

function BriefRowItem({
  row,
  emphasizeRepeat,
}: {
  row: BriefRow;
  emphasizeRepeat?: boolean;
}) {
  return (
    <li
      className={
        emphasizeRepeat
          ? "border-l-4 border-sky-700 bg-sky-50 px-4 py-4 text-sm"
          : "px-4 py-3 text-sm"
      }
    >
      <div className="flex flex-wrap items-center gap-2">
        <Link
          href={row.primaryHref}
          className={
            emphasizeRepeat
              ? "text-base font-semibold text-sky-950 hover:underline"
              : "font-medium text-blue-800 hover:underline"
          }
        >
          {row.displayName}
        </Link>
        {row.proxyLine && (
          <span className="text-xs text-zinc-600">{row.proxyLine}</span>
        )}
        {row.isRepeatGuest && (
          <span className="rounded bg-sky-800 px-2 py-0.5 text-xs font-semibold text-white">
            リピーター
          </span>
        )}
        {row.guestResolutionStatus === "unresolved" && (
          <span className="rounded bg-amber-100 px-1.5 py-0.5 text-xs text-amber-900">
            紐付け待ち
          </span>
        )}
        {row.repeatPrepAvailable && (
          <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-xs text-emerald-900">
            リピート準備
          </span>
        )}
      </div>
      <p className="mt-1 text-xs text-zinc-500">
        {row.checkInDate} – {row.checkOutDate}
        {row.roomLabel ? ` · ${row.roomLabel}` : ""}
        {row.source ? ` · ${row.source}` : ""}
      </p>
      {row.purpose && (
        <p className="mt-1 text-sm font-medium text-zinc-900">
          目的: {row.purpose}
        </p>
      )}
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
        <span className="mt-2 flex flex-wrap items-baseline gap-3 text-xs">
          <Link
            href={`/guests/${row.guestId}`}
            className="font-medium text-blue-800 underline"
          >
            見る
          </Link>
          <Link
            href={`/guests/${row.guestId}/stays/${row.reservationId}`}
            className="text-blue-800 underline"
          >
            この滞在の記録
          </Link>
          <Link
            href={`/guests/${row.guestId}#stay-history`}
            className="text-zinc-700 underline"
          >
            滞在履歴
          </Link>
          <Link
            href={`/guests/${row.guestId}/record?reservationId=${row.reservationId}`}
            className="text-zinc-700 underline"
          >
            記録する
          </Link>
          {row.profileGapCount > 0 && (
            <span className="text-[11px] text-zinc-400">
              未記録 {row.profileGapCount}
            </span>
          )}
        </span>
      )}
    </li>
  );
}

export function AvoidUnconfirmedNotice({ brief }: { brief: TodaysBrief }) {
  if (brief.avoidUnconfirmedNames.length === 0) return null;
  return (
    <div className="rounded-lg border border-zinc-300 bg-zinc-50 px-4 py-3 text-zinc-900">
      <p className="text-sm font-medium">
        食べられない・避けたいもの未確認：{brief.avoidUnconfirmedNames.length}名
      </p>
      <p className="mt-1 text-xs text-zinc-600">
        {brief.avoidUnconfirmedNames.join("、")}
      </p>
    </div>
  );
}

export function RecognitionMetricsPanel({ brief }: { brief: TodaysBrief }) {
  if (
    brief.recognitionMetrics.repeatTotal === 0 &&
    brief.recognitionMetrics.prepTotal === 0
  ) {
    return null;
  }
  return (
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
  );
}

export type IdentityCheckUnresolvedRow = {
  id: string;
  bookerName: string;
  checkInDate: string;
  checkOutDate: string;
};

/**
 * 同一人物かもしれない人の確認を促す表示（today's Inn の最上段）。
 * 個別タブは置かず、まずここで確認してもらう。
 */
export function IdentityCheckPanel({
  brief,
  unresolvedRows,
}: {
  brief: TodaysBrief;
  unresolvedRows: IdentityCheckUnresolvedRow[];
}) {
  const pendingCount = brief.pendingRepeatMatches.length;
  if (pendingCount === 0 && brief.unresolvedCount === 0) return null;
  return (
    <section className="rounded-xl border-2 border-red-400 bg-red-50">
      <h2 className="border-b border-red-200 px-4 py-3 font-semibold text-red-950">
        同一人物の確認（要確認 {pendingCount + brief.unresolvedCount}）
      </h2>
      <p className="px-4 pt-2 text-xs text-red-900">
        同じお客様かどうか、まず確認してください。
      </p>
      {pendingCount > 0 && (
        <ul className="divide-y divide-red-100">
          {brief.pendingRepeatMatches.map((m) => (
            <li key={m.reservationId} className="px-4 py-3 text-sm">
              <Link
                href={`/resolution/${m.reservationId}`}
                className="font-medium text-blue-800 underline"
              >
                {m.bookerName}
              </Link>
              <span className="text-xs text-zinc-600"> · 到着 {m.checkInDate}</span>
              {m.deferredRecently && (
                <span className="ml-2 rounded bg-zinc-200 px-1.5 py-0.5 text-xs text-zinc-800">
                  あとで（保留）
                </span>
              )}
              <p className="mt-1 text-zinc-900">
                前回いらした　{m.candidateName}様かもしれません
              </p>
              <p className="text-xs text-zinc-600">
                {m.reasons.map(matchReasonLabel).join(" · ")}
              </p>
            </li>
          ))}
        </ul>
      )}
      {unresolvedRows.length > 0 && (
        <ul className="divide-y divide-red-100">
          {unresolvedRows.map((r) => (
            <li key={r.id} className="px-4 py-3 text-sm">
              <Link
                href={`/resolution/${r.id}`}
                className="font-medium text-blue-800 underline"
              >
                {r.bookerName}
              </Link>
              <span className="ml-2 rounded bg-red-100 px-1.5 py-0.5 text-xs text-red-900">
                紐付け待ち
              </span>
              <p className="mt-1 text-xs text-zinc-600">
                {r.checkInDate} – {r.checkOutDate}
              </p>
            </li>
          ))}
        </ul>
      )}
      {brief.unresolvedCount > unresolvedRows.length && (
        <p className="px-4 py-2 text-xs text-red-900">
          ほか {brief.unresolvedCount - unresolvedRows.length} 件あります。
          <Link href="/resolution" className="ml-1 font-medium underline">
            同一人物の確認を開く
          </Link>
        </p>
      )}
    </section>
  );
}

