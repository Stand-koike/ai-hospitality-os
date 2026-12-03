"use client";

import { QuickCapture } from "./quick-capture";
import { TimelineNoteForm } from "./timeline-note-form";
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
};

const ALL_CATEGORIES = MOMENT_CATEGORIES;

export function ProfileGapsPanel({
  guestId,
  gaps,
  relatedReservationId,
  safetyLines,
  latestByCategory,
}: Props) {
  const captureCategories = ALL_CATEGORIES.filter((c) => c.includeInGapNudges);

  const nonCareLatest = latestByCategory.filter(
    (m) =>
      !["favorite", "memory", "anniversary"].includes(m.categoryId),
  );

  return (
    <section className="mt-4 rounded-xl border border-violet-200 bg-violet-50/40 p-4">
      <h2 className="font-medium text-violet-950">プロフィール・配慮</h2>

      {safetyLines.length > 0 && (
        <div className="mt-3 rounded-lg border border-red-200 bg-red-50/80 p-3">
          <h3 className="text-xs font-medium text-red-950">安全上の注意</h3>
          <ul className="mt-1 space-y-1 text-sm text-red-950">
            {safetyLines.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </div>
      )}

      {!gaps.isNewGuest && nonCareLatest.length === 0 && (
        <p className="mt-2 text-sm text-violet-900">
          リピートのお客様です。気づきをカテゴリ付きで残すと準備リストと前回までの記録に反映されます。
        </p>
      )}
      {gaps.isNewGuest && gaps.profileGapCount > 0 && (
        <p className="mt-2 text-sm text-violet-900">
          初めてのお客様です（未記録のカテゴリ {gaps.profileGapCount}）
        </p>
      )}

      <div className="mt-4">
        <QuickCapture
          guestId={guestId}
          categories={captureCategories}
          relatedReservationId={relatedReservationId}
        />
      </div>

      <div className="mt-4">
        <TimelineNoteForm guestId={guestId} />
      </div>
    </section>
  );
}