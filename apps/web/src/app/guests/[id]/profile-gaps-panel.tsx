"use client";

import { formatFacilityDateTime } from "@/lib/time/format-facility";
import {
  formatUnlinkReviewLine,
  type ProfileCareMomentLine,
} from "@/lib/guests/profile-display-format";
import { QuickCapture } from "./quick-capture";
import { TimelineNoteForm } from "./timeline-note-form";
import { MOMENT_CATEGORIES } from "@/lib/moments/categories";

type GapsPayload = {
  isNewGuest: boolean;
  profileGapCount: number;
  gaps: { categoryId: string; label: string }[];
};

type UnlinkReviewLine = {
  id: string;
  summary: string;
  categoryLabel: string;
  recordedAt: string;
  createdBy: string | null;
};

type Props = {
  guestId: string;
  gaps: GapsPayload;
  relatedReservationId: string | null;
  safetyLines: string[];
  unlinkReviewLines: UnlinkReviewLine[];
  careMealMoments: ProfileCareMomentLine[];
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
  unlinkReviewLines,
  careMealMoments,
  latestByCategory,
}: Props) {
  const captureCategories = ALL_CATEGORIES.filter((c) => c.includeInGapNudges);

  const nonCareLatest = latestByCategory.filter(
    (m) =>
      !["food_drink", "health_allergy", "avoid_dislikes", "health_other", "health_diet"].includes(
        m.categoryId,
      ),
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

      {unlinkReviewLines.length > 0 && (
        <ul className="mt-3 space-y-1 text-sm text-amber-950">
          {unlinkReviewLines.map((m) => (
            <li
              key={m.id}
              className="rounded border border-amber-200 bg-amber-50/80 px-2 py-1"
            >
              {formatUnlinkReviewLine(m)}
            </li>
          ))}
        </ul>
      )}

      {careMealMoments.length > 0 && (
        <div className="mt-3">
          <h3 className="text-xs font-medium text-violet-900">
            配慮・食事（記録一覧）
          </h3>
          <ul className="mt-1 space-y-1 text-sm text-zinc-800">
            {careMealMoments.map((m) => (
              <li key={m.id}>
                {m.safetyLabel ? (
                  <span className="font-medium text-red-900">{m.safetyLabel}</span>
                ) : (
                  <>
                    <span className="text-xs text-zinc-500">{m.categoryLabel}: </span>
                    {m.summary}
                  </>
                )}
                <span className="ml-2 text-xs text-zinc-400">
                  （{formatFacilityDateTime(m.recordedAt)}
                  {m.createdBy ? ` · ${m.createdBy}` : ""}）
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {!gaps.isNewGuest && nonCareLatest.length === 0 && careMealMoments.length === 0 && (
        <p className="mt-2 text-sm text-violet-900">
          リピートのお客様です。気づきをカテゴリ付きで残すと準備と AI 提案に使えます。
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
      {nonCareLatest.length > 0 && (
        <ul className="mt-3 space-y-1 text-sm text-zinc-800">
          {nonCareLatest.map((m) => (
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
      <div className="mt-4 border-t border-violet-200/60 pt-3">
        <TimelineNoteForm
          guestId={guestId}
          relatedReservationId={relatedReservationId}
        />
      </div>
    </section>
  );
}