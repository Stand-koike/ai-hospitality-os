"use client";

import { formatFacilityDateTime } from "@/lib/time/format-facility";
import { QuickCapture } from "./quick-capture";
import { MOMENT_CATEGORIES } from "@/lib/moments/categories";

type GapsPayload = {
  isNewGuest: boolean;
  profileGapCount: number;
  gaps: { categoryId: string; label: string }[];
};

type Props = {
  guestId: string;
  gaps: GapsPayload;
  relatedReservationId: string | null;
  latestByCategory: {
    categoryId: string;
    label: string;
    summary: string;
    createdBy?: string | null;
    recordedAt?: string;
  }[];
};

const ALL_CATEGORIES = MOMENT_CATEGORIES;

export function ProfileGapsPanel({
  guestId,
  gaps,
  relatedReservationId,
  latestByCategory,
}: Props) {
  const captureCategories = ALL_CATEGORIES.filter((c) => c.includeInGapNudges);

  return (
    <section className="mt-4 rounded-xl border border-violet-200 bg-violet-50/40 p-4">
      <h2 className="font-medium text-violet-950">ゲスト・プロフィール</h2>
      {!gaps.isNewGuest && latestByCategory.length === 0 && (
        <p className="mt-2 text-sm text-violet-900">
          リピートゲストです。気づきをカテゴリ付きで残すと準備と AI 提案に使えます。
        </p>
      )}
      {gaps.isNewGuest && gaps.profileGapCount > 0 && (
        <p className="mt-2 text-sm text-violet-900">
          まだ分かっていないこと（
          <strong>{gaps.profileGapCount}</strong>）— 気づいたら短く残してください
        </p>
      )}
      {gaps.isNewGuest && gaps.profileGapCount === 0 && (
        <p className="mt-2 text-sm text-emerald-800">
          初回プロフィールの主要カテゴリは記録済みです
        </p>
      )}
      {gaps.isNewGuest && gaps.gaps.length > 0 && (
        <ul className="mt-2 list-inside list-disc text-sm text-violet-900">
          {gaps.gaps.map((g) => (
            <li key={g.categoryId}>{g.label}</li>
          ))}
        </ul>
      )}
      {latestByCategory.length > 0 && (
        <ul className="mt-3 space-y-1 text-sm text-zinc-800">
          {latestByCategory.map((m) => (
            <li key={m.categoryId}>
              <span className="text-xs text-zinc-500">{m.label}: </span>
              {m.summary}
              {m.recordedAt && (
                <span className="ml-2 text-xs text-zinc-400">
                  ({formatFacilityDateTime(m.recordedAt)}
                  {m.createdBy ? ` · ${m.createdBy}` : ""})
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
      <QuickCapture
        guestId={guestId}
        relatedReservationId={relatedReservationId}
        categories={captureCategories}
        initialCategoryId={gaps.gaps[0]?.categoryId ?? null}
      />
    </section>
  );
}