import Link from "next/link";
import { notFound } from "next/navigation";
import { getGuestById } from "@/lib/repositories/guests";
import { buildGuestSummary } from "@/lib/guests/summary";
import { listMergedTimelineForGuest } from "@/lib/timeline/merged";
import { dynamic } from "@/lib/route-segment-config";
import { TimelineNoteForm } from "../timeline-note-form";

export { dynamic };

type Props = { params: Promise<{ id: string }> };

import { formatFacilityDateTime } from "@/lib/time/format-facility";

export default async function GuestTimelinePage({ params }: Props) {
  const { id } = await params;
  const guest = getGuestById(id);
  if (!guest) notFound();

  const summary = buildGuestSummary(id);
  const timeline = listMergedTimelineForGuest(id);

  return (
    <main className="mx-auto max-w-2xl px-6 py-10">
      <Link href={`/guests/${id}`} className="text-sm text-blue-700 underline">
        ← お客様情報
      </Link>
      <h1 className="mt-3 text-2xl font-semibold">
        記録の時系列 — {guest.displayName}
      </h1>
      <p className="mt-1 text-sm text-zinc-600">
        自由メモとカテゴリ記録を時系列で表示します。追記のみ。
      </p>

      <section className="mt-6 rounded-xl border border-zinc-200 bg-white p-4">
        {timeline.length === 0 ? (
          <p className="text-sm text-zinc-500">まだメモはありません。</p>
        ) : (
          <ul className="divide-y divide-zinc-100 text-sm">
            {timeline.map((e) => (
              <li key={e.id} className="py-3">
                <time className="text-xs text-zinc-500">
                  {formatFacilityDateTime(e.occurredAt)}
                </time>
                {e.kind === "guest_moment" ? (
                  <p className="mt-1 text-zinc-800">
                    <span className="mr-2 rounded bg-violet-100 px-1 text-xs text-violet-900">
                      {e.categoryLabel}
                    </span>
                    {e.unlinkReview ? (
                      <span className="mr-1 text-xs font-medium text-amber-900">
                        要確認（紐付け解除済みの予約で記録）
                      </span>
                    ) : null}
                    {e.summary}
                    {e.detail && (
                      <span className="mt-1 block text-xs text-zinc-600">
                        {e.detail}
                      </span>
                    )}
                  </p>
                ) : (
                  <p className="mt-1 whitespace-pre-wrap text-zinc-800">{e.body}</p>
                )}
              </li>
            ))}
          </ul>
        )}
        <TimelineNoteForm
          guestId={id}
          relatedReservationId={summary?.currentReservation?.id ?? null}
        />
      </section>
    </main>
  );
}