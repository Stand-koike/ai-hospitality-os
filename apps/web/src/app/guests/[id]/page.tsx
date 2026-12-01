import Link from "next/link";
import { notFound } from "next/navigation";
import { buildGuestSummary } from "@/lib/guests/summary";
import { listTimelineForGuest } from "@/lib/repositories/timeline";
import { dynamic } from "@/lib/route-segment-config";
import { TimelineNoteForm } from "./timeline-note-form";

export { dynamic };

type Props = { params: Promise<{ id: string }> };

function formatWhen(iso: string) {
  return iso.slice(0, 16).replace("T", " ");
}

export default async function GuestDetailPage({ params }: Props) {
  const { id } = await params;
  const summary = buildGuestSummary(id);
  if (!summary) notFound();

  const timeline = listTimelineForGuest(id).sort((a, b) =>
    a.occurredAt.localeCompare(b.occurredAt),
  );

  const current = summary.currentReservation;

  return (
    <main className="mx-auto max-w-2xl px-6 py-10">
      <Link href="/" className="text-sm text-blue-700 underline">
        ← Today&apos;s Brief
      </Link>
      <Link href="/guests" className="ml-4 text-sm text-blue-700 underline">
        Guest 一覧
      </Link>

      <header className="mt-3">
        <p className="text-sm font-medium text-zinc-500">Guest Summary</p>
        <h1 className="text-2xl font-semibold">{summary.displayName}</h1>
        <p className="mt-1 text-sm text-zinc-600">
          {summary.contactEmail ?? "—"} / {summary.contactPhone ?? "—"}
        </p>
      </header>

      <section className="mt-8 rounded-xl border border-zinc-200 bg-white p-4">
        <h2 className="font-medium text-zinc-800">今回の滞在</h2>
        {current ? (
          <dl className="mt-3 space-y-1 text-sm text-zinc-700">
            <div>
              <dt className="inline text-zinc-500">日程: </dt>
              <dd className="inline">
                {current.checkInDate} – {current.checkOutDate}
              </dd>
            </div>
            {summary.currentStayRoom && (
              <div>
                <dt className="inline text-zinc-500">部屋: </dt>
                <dd className="inline">{summary.currentStayRoom}</dd>
              </div>
            )}
            {current.source && (
              <div>
                <dt className="inline text-zinc-500">経路: </dt>
                <dd className="inline">{current.source}</dd>
              </div>
            )}
            {current.notes && (
              <div>
                <dt className="inline text-zinc-500">メモ: </dt>
                <dd className="inline">{current.notes}</dd>
              </div>
            )}
          </dl>
        ) : (
          <p className="mt-2 text-sm text-zinc-500">紐付け済みの予約がありません。</p>
        )}
      </section>

      <section className="mt-4 rounded-xl border border-zinc-200 bg-white p-4">
        <h2 className="font-medium text-zinc-800">滞在履歴</h2>
        <ul className="mt-3 space-y-1 text-sm text-zinc-700">
          <li>完了した滞在: {summary.completedStayCount} 回</li>
          <li>予定の滞在: {summary.plannedStayCount} 件</li>
          <li>
            直近のチェックアウト:{" "}
            {summary.lastCompletedCheckOut ?? "（まだなし）"}
          </li>
        </ul>
        {summary.completedStayCount > 0 && (
          <p className="mt-2 text-xs text-sky-800">
            リピートゲスト（過去に完了した滞在があります）
          </p>
        )}
      </section>

      <section className="mt-4 rounded-xl border border-zinc-200 bg-white p-4">
        <h2 className="font-medium text-zinc-800">Timeline（直近）</h2>
        <p className="mt-1 text-xs text-zinc-500">
          AI 要約は Step 8 で追加予定。いまはスタッフメモのみ。
        </p>
        {timeline.length === 0 ? (
          <p className="mt-3 text-sm text-zinc-500">まだメモはありません。</p>
        ) : (
          <ul className="mt-3 divide-y divide-zinc-100 text-sm">
            {timeline.slice(-5).map((e) => (
              <li key={e.id} className="py-2">
                <time className="text-xs text-zinc-500">{formatWhen(e.occurredAt)}</time>
                <p className="mt-0.5 whitespace-pre-wrap text-zinc-800">{e.body}</p>
              </li>
            ))}
          </ul>
        )}
        {summary.timelineTotalCount > 5 && (
          <Link
            href={`/guests/${id}/timeline`}
            className="mt-2 inline-block text-sm text-blue-700 underline"
          >
            すべてのメモ（{summary.timelineTotalCount} 件）
          </Link>
        )}
        {summary.timelineTotalCount <= 5 && summary.timelineTotalCount > 0 && (
          <Link
            href={`/guests/${id}/timeline`}
            className="mt-2 inline-block text-sm text-blue-700 underline"
          >
            Timeline を開く
          </Link>
        )}
        <TimelineNoteForm
          guestId={id}
          relatedReservationId={current?.id ?? null}
        />
      </section>
    </main>
  );
}