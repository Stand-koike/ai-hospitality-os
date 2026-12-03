import Link from "next/link";
import { buildPrepChecklistForReservation } from "@/lib/profiling/prep-checklist";
import { buildRepeatPrepBrief } from "@/lib/profiling/repeat-prep";
import { PrepChecklistPanel } from "./prep-checklist-panel";

type Props = { guestId: string; reservationId: string | null };

export function RepeatPrepSection({ guestId, reservationId }: Props) {
  const prep = buildRepeatPrepBrief(guestId, reservationId);
  if (!prep.eligible) return null;
  const checklist =
    reservationId != null
      ? buildPrepChecklistForReservation(guestId, reservationId)
      : [];

  return (
    <section
      className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50/50 p-4"
      id="repeat-prep"
    >
      <h2 className="font-medium text-emerald-950">リピート準備</h2>
      {prep.checkInDate && (
        <p className="mt-1 text-xs text-emerald-900">
          到着予定: {prep.checkInDate}
          {prep.seasonLabel ? ` · ${prep.seasonLabel}` : ""}
        </p>
      )}
      {prep.seasonalRules.length > 0 && (
        <ul className="mt-2 text-xs text-emerald-900">
          {prep.seasonalRules.map((r) => (
            <li key={r.ruleId}>
              {r.label}: {r.excerpt}
            </li>
          ))}
        </ul>
      )}
      {prep.lastCompletedCheckOut && (
        <p className="mt-1 text-sm text-zinc-700">
          前回の滞在: {prep.lastCompletedCheckIn ?? "—"} –{" "}
          {prep.lastCompletedCheckOut}
          {prep.lastVisitSource === "past_reservation" && (
            <span className="ml-1 text-xs text-zinc-500">（予約履歴）</span>
          )}
        </p>
      )}

      {checklist.length > 0 && (
        <PrepChecklistPanel
          guestId={guestId}
          reservationId={reservationId!}
          items={checklist}
        />
      )}

      {prep.priorityMoments.length > 0 && (
        <div className="mt-3">
          <h3 className="text-xs font-medium text-zinc-600">配慮・食事（優先）</h3>
          <ul className="mt-1 space-y-1 text-sm text-zinc-800">
            {prep.priorityMoments.map((m) => (
              <li key={m.momentId}>
                <strong>{m.categoryLabel}: </strong>
                {m.summary}
              </li>
            ))}
          </ul>
        </div>
      )}

      {prep.otherMoments.length > 0 && (
        <ul className="mt-3 space-y-1 text-sm text-zinc-700">
          {prep.otherMoments.map((m) => (
            <li key={m.momentId}>
              <span className="text-zinc-500">{m.categoryLabel}: </span>
              {m.summary}
            </li>
          ))}
        </ul>
      )}

      {prep.pastParties.length > 0 && (
        <div className="mt-3">
          <h3 className="text-xs font-medium text-zinc-600">過去の同行</h3>
          <ul className="mt-1 space-y-1 text-sm text-zinc-700">
            {prep.pastParties.map((p) => (
              <li key={p.reservationId}>
                大人 {p.adultsCount} / 子ども {p.childrenCount}
                {p.relationshipLabel ? ` · ${p.relationshipLabel}` : ""}
                {p.memberNames ? `（${p.memberNames}）` : ""}
              </li>
            ))}
          </ul>
        </div>
      )}

      {(prep.profileGaps.length > 0 || prep.partyGap) && (
        <p className="mt-3 text-sm text-amber-900">
          まだ薄い情報:{" "}
          {[
            ...prep.profileGaps.map((g) => g.label),
            prep.partyGap ? "今回の同行構成" : null,
          ]
            .filter(Boolean)
            .join("、")}
        </p>
      )}

      <Link
        href="#profile-capture"
        className="mt-2 inline-block text-xs text-emerald-800 underline"
      >
        不足分を記録する
      </Link>
    </section>
  );
}