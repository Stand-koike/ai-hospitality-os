import Link from "next/link";
import { notFound } from "next/navigation";
import { buildGuestSummary } from "@/lib/guests/summary";
import { guestCallName } from "@/lib/guests/display-name";
import { listMergedTimelineForGuest } from "@/lib/timeline/merged";
import { formatFacilityDateTime } from "@/lib/time/format-facility";
import { dynamic } from "@/lib/route-segment-config";
import {
  returnLinkLabel,
  safeReturnPath,
  selfPath,
  withReturnPath,
} from "@/lib/return-path";

export { dynamic };

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ from?: string }>;
};

export default async function GuestTimelinePage({
  params,
  searchParams,
}: Props) {
  const { id } = await params;
  const sp = await searchParams;
  const returnTo = safeReturnPath(sp.from);
  const self = selfPath(`/guests/${id}/timeline`, returnTo);
  const summary = buildGuestSummary(id);
  if (!summary) notFound();

  const entries = [...listMergedTimelineForGuest(id)].sort((a, b) =>
    b.occurredAt.localeCompare(a.occurredAt),
  );
  const callName = guestCallName(id, summary.currentReservation);

  return (
    <main className="mx-auto max-w-2xl px-6 py-10">
      <Link
        href={returnTo ?? `/guests/${id}`}
        className="text-sm text-blue-700 underline"
      >
        {returnLinkLabel(returnTo, "← お客様情報")}
      </Link>
      <header className="mt-3">
        <p className="text-sm font-medium text-zinc-500">すべてのメモ・記録</p>
        <h1 className="text-2xl font-semibold">{callName}</h1>
        <p className="mt-1 text-sm text-zinc-600">
          時系列メモとカテゴリ付きの記録を、新しい順にすべて表示します。滞在に紐付かないメモもここで読めます。
        </p>
      </header>

      <section className="mt-6 rounded-xl border border-zinc-200 bg-white p-4">
        {entries.length === 0 ? (
          <p className="text-sm text-zinc-500">メモ・記録はまだありません。</p>
        ) : (
          <ul className="divide-y divide-zinc-100 text-sm">
            {entries.map((e) => (
              <li key={`${e.kind}-${e.id}`} className="py-3">
                {e.kind === "guest_moment" ? (
                  <p className="text-zinc-800">
                    <span className="mr-2 rounded bg-violet-100 px-1.5 py-0.5 text-xs text-violet-900">
                      {e.categoryLabel}
                    </span>
                    {e.summary}
                  </p>
                ) : (
                  <p className="whitespace-pre-wrap text-zinc-800">{e.body}</p>
                )}
                <p className="mt-1 text-[11px] text-zinc-500">
                  {formatFacilityDateTime(e.occurredAt)}
                  {e.createdBy ? ` · ${e.createdBy}` : ""}
                </p>
              </li>
            ))}
          </ul>
        )}
        <Link
          href={withReturnPath(`/guests/${id}/record`, self)}
          className="mt-3 inline-block text-sm text-blue-700 underline"
        >
          記録・編集する
        </Link>
      </section>
    </main>
  );
}
