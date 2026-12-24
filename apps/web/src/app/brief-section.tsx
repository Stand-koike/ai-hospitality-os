import Link from "next/link";
import type { BriefRow, TodaysBrief } from "@/lib/brief/today";
import { splitRepeatRows } from "@/lib/brief/sort-rows";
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
        <span className="mt-2 flex flex-wrap gap-3 text-xs">
          <Link
            href={`/guests/${row.guestId}`}
            className="font-medium text-blue-800 underline"
          >
            見る
          </Link>
          <Link
            href={`/guests/${row.guestId}/record?reservationId=${row.reservationId}`}
            className="text-zinc-700 underline"
          >
            記録する
          </Link>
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

export function UnresolvedNotice({ brief }: { brief: TodaysBrief }) {
  if (brief.unresolvedCount === 0) return null;
  return (
    <p className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
      お客様の紐付け待ち: <strong>{brief.unresolvedCount}</strong> 件 —{" "}
      <Link href="/resolution" className="font-medium underline">
        同一人物の確認
      </Link>
    </p>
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

export function PendingRepeatMatchesPanel({ brief }: { brief: TodaysBrief }) {
  if (brief.pendingRepeatMatches.length === 0) return null;
  return (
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
  );
}

export function BriefSections({ brief }: { brief: TodaysBrief }) {
  const arrivalSplit = splitRepeatRows(brief.arrivals);
  const departureSplit = splitRepeatRows(brief.departures);

  return (
    <div className="flex flex-col gap-6">
      <AvoidUnconfirmedNotice brief={brief} />
      <UnresolvedNotice brief={brief} />
      <RecognitionMetricsPanel brief={brief} />
      <PendingRepeatMatchesPanel brief={brief} />
      {brief.inHouseCount > 0 && (
        <p className="text-sm text-zinc-600">
          館内滞在: <strong>{brief.inHouseCount}</strong> 組 —{" "}
          <Link href="/in-house" className="font-medium text-blue-800 underline">
            館内一覧
          </Link>
        </p>
      )}
      {arrivalSplit.repeats.length > 0 && (
        <BriefList
          title={`リピーター到着（${arrivalSplit.repeats.length}）`}
          rows={arrivalSplit.repeats}
          emptyMessage=""
          emphasizeRepeats
        />
      )}
      <BriefList
        title={
          arrivalSplit.repeats.length > 0
            ? `その他の到着（${arrivalSplit.others.length}）`
            : `到着（${brief.arrivals.length}）`
        }
        rows={arrivalSplit.others}
        emptyMessage="本日の到着はありません。"
      />
      {departureSplit.repeats.length > 0 && (
        <BriefList
          title={`リピーター出発（${departureSplit.repeats.length}）`}
          rows={departureSplit.repeats}
          emptyMessage=""
          emphasizeRepeats
        />
      )}
      <BriefList
        title={
          departureSplit.repeats.length > 0
            ? `その他の出発（${departureSplit.others.length}）`
            : `出発（${brief.departures.length}）`
        }
        rows={departureSplit.others}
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
