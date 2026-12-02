import Link from "next/link";
import { notFound } from "next/navigation";
import { buildGuestSummary } from "@/lib/guests/summary";
import { MOMENT_CATEGORIES } from "@/lib/moments/categories";
import { dynamic } from "@/lib/route-segment-config";
import { MobileQuickCapture } from "../mobile-quick-capture";

export { dynamic };

type Props = { params: Promise<{ id: string }> };

export default async function GuestCapturePage({ params }: Props) {
  const { id } = await params;
  const summary = buildGuestSummary(id);
  if (!summary) notFound();

  const categories = MOMENT_CATEGORIES.filter((c) => c.includeInGapNudges);

  return (
    <main className="mx-auto min-h-screen max-w-lg bg-zinc-50 px-4 py-6 pb-24">
      <Link href={`/guests/${id}`} className="text-sm text-blue-700 underline">
        ← Guest Summary
      </Link>
      <h1 className="mt-2 text-xl font-semibold">{summary.displayName}</h1>
      <p className="mt-1 text-sm text-zinc-600">
        フロア向けクイックキャプチャ（大きなボタン・3タップ）
      </p>
      <MobileQuickCapture
        guestId={id}
        relatedReservationId={summary.currentReservation?.id ?? null}
        categories={categories}
      />
    </main>
  );
}