import Link from "next/link";
import { notFound } from "next/navigation";
import { getGuestById } from "@/lib/repositories/guests";
import { listTimelineForGuest } from "@/lib/repositories/timeline";
import { buildGuestSummary } from "@/lib/guests/summary";
import { dynamic } from "@/lib/route-segment-config";
import { TimelineNoteForm } from "../timeline-note-form";

export { dynamic };

type Props = { params: Promise<{ id: string }> };

function formatWhen(iso: string) {
  return iso.slice(0, 16).replace("T", " ");
}

export default async function GuestTimelinePage({ params }: Props) {
  const { id } = await params;
  const guest = getGuestById(id);
  if (!guest) notFound();

  const summary = buildGuestSummary(id);
  const timeline = listTimelineForGuest(id).sort((a, b) =>
    a.occurredAt.localeCompare(b.occurredAt),
  );

  return (
    <main className="mx-auto max-w-2xl px-6 py-10">
      <Link href={`/guests/${id}`} className="text-sm text-blue-700 underline">
        ← Guest Summary
      </Link>
      <h1 className="mt-3 text-2xl font-semibold">Timeline — {guest.displayName}</h1>
      <p className="mt-1 text-sm text-zinc-600">
        追記のみ。古いメモから新しいメモの順に表示します。
      </p>

      <section className="mt-6 rounded-xl border border-zinc-200 bg-white p-4">
        {timeline.length === 0 ? (
          <p className="text-sm text-zinc-500">まだメモはありません。</p>
        ) : (
          <ul className="divide-y divide-zinc-100 text-sm">
            {timeline.map((e) => (
              <li key={e.id} className="py-3">
                <time className="text-xs text-zinc-500">{formatWhen(e.occurredAt)}</time>
                <p className="mt-1 whitespace-pre-wrap text-zinc-800">{e.body}</p>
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