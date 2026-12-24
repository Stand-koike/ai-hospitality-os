"use client";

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
  safetyLines: string[];
  latestByCategory: {
    categoryId: string;
    label: string;
    summary: string;
    createdBy?: string | null;
    recordedAt?: string;
  }[];
  recordedPresetKeys?: string[];
};

const ALL_CATEGORIES = MOMENT_CATEGORIES;

export function ProfileGapsPanel({
  guestId,
  gaps,
  relatedReservationId,
  safetyLines,
  latestByCategory,
  recordedPresetKeys = [],
}: Props) {
  const captureCategories = [...ALL_CATEGORIES].sort((a, b) => {
    if (a.id === "caution") return -1;
    if (b.id === "caution") return 1;
    return 0;
  });

  const nonCareLatest = latestByCategory.filter(
    (m) =>
      !["favorite", "memory", "anniversary"].includes(m.categoryId),
  );

  return (
    <section className="mt-4 rounded-lg border border-zinc-200 bg-white p-4">
      <h2 className="font-medium text-zinc-900">記録</h2>
      <p className="mt-1 text-xs text-zinc-500">
        注意・NG はまずここ（「注意・NG」が選択中です）に、食べられないものはこの下の「食べられない・避けたいもの」に記録してください。時系列メモは滞在中のメモ専用です。
      </p>

      {safetyLines.length > 0 && (
        <ul className="mt-3 space-y-1 border border-red-200 bg-red-50 p-3 text-sm text-red-950">
          {safetyLines.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      )}

      {!gaps.isNewGuest && nonCareLatest.length === 0 && (
        <p className="mt-2 text-sm text-zinc-600">
          気づきをカテゴリ付きで残すと、お客様のナレッジと滞在の記録に残ります。
        </p>
      )}
      {gaps.isNewGuest && gaps.profileGapCount > 0 && (
        <p className="mt-2 text-sm text-zinc-600">
          未記録のカテゴリ: {gaps.profileGapCount}
        </p>
      )}

      <QuickCapture
        guestId={guestId}
        categories={captureCategories}
        relatedReservationId={relatedReservationId}
        recordedPresetKeys={recordedPresetKeys}
      />
    </section>
  );
}