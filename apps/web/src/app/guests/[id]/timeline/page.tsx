import Link from "next/link";
import { notFound } from "next/navigation";
import { getGuestById } from "@/lib/repositories/guests";
import { listMergedTimelineForGuest } from "@/lib/timeline/merged";
import { dynamic } from "@/lib/route-segment-config";
import { formatFacilityDateTime } from "@/lib/time/format-facility";

export { dynamic };

type Props = { params: Promise<{ id: string }> };

export default async function GuestTimelinePage({ params }: Props) {
  const { id } = await params;
  const guest = getGuestById(id);
  if (!guest) notFound();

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
        カテゴリ記録と過去の自由メモを時系列で表示します（閲覧のみ）。
      </p>
      <p className="mt-2 text-sm">
        <Link
          href={`/guests/${id}#profile-capture`}
          className="text-blue-700 underline"
        >
          お客様情報で記録を追加
        </Link>
      </p>

      <section className="mt-6 rounded-lg border border-zinc-200 bg-white p-4">
        {timeline.length === 0 ? (
          <p className="text-sm text-zinc-500">まだ記録はありません。</p>
        ) : (
          <ul className="divide-y divide-zinc-100 text-sm">
            {timeline.map((e) => (
              <li key={e.id} className="py-3">
                <time className="text-xs text-zinc-500">
                  {formatFacilityDateTime(e.occurredAt)}
                </time>
                {e.createdBy && (
                  <span className="ml-2 text-xs text-zinc-500">
                    · {e.createdBy}
                  </span>
                )}
                {e.kind === "guest_moment" ? (
                  <p className="mt-1 text-zinc-800">
                    <span className="mr-2 text-xs font-medium text-zinc-600">
                      {e.categoryLabel}
                    </span>
                    {e.unlinkReview ? (
                      <span className="mr-1 text-xs text-amber-900">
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
                  <p className="mt-1 whitespace-pre-wrap text-zinc-800">
                    <span className="mr-2 text-xs text-zinc-500">（自由メモ）</span>
                    {e.body}
                  </p>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}