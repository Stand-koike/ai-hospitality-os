import { buildShortPrep } from "@/lib/profiling/prep-short";
import { isReturningGuest } from "@/lib/guests/repeat";

type Props = { guestId: string; reservationId: string | null };

export function RepeatPrepSection({ guestId, reservationId }: Props) {
  if (!isReturningGuest(guestId)) return null;
  const prep = buildShortPrep(guestId);
  void reservationId;

  return (
    <section
      className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50/50 p-4"
      id="repeat-prep"
    >
      <h2 className="font-medium text-emerald-950">準備リスト</h2>
      <ol className="mt-3 space-y-3 text-sm text-zinc-800">
        {prep.avoidLine ? (
          <li className="font-medium text-red-950">{prep.avoidLine}</li>
        ) : (
          <li className="text-amber-900">食べられない・避けたいもの: 未登録</li>
        )}
        {prep.lastNoteLine ? (
          <li>{prep.lastNoteLine}</li>
        ) : (
          <li className="text-zinc-500">前回の一言: まだありません</li>
        )}
        <li>
          <span className="font-medium text-indigo-950">今日のまとめ: </span>
          <span className="text-zinc-700">{prep.todaysSummaryLine}</span>
        </li>
      </ol>
    </section>
  );
}