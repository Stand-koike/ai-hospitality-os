import { formatFacilityDateTime } from "@/lib/time/format-facility";

export type ProfileCareMomentLine = {
  id: string;
  categoryLabel: string;
  summary: string;
  subjectWho: string | null;
  recordedAt: string;
  createdBy: string | null;
  safetyLabel: string | null;
  unlinkReview: boolean;
};

export function formatUnlinkReviewLine(input: {
  categoryLabel: string;
  summary: string;
  recordedAt: string;
  createdBy: string | null;
}) {
  return `要確認（紐付け解除済みの予約で記録）— ${input.categoryLabel}: ${input.summary}（${formatFacilityDateTime(input.recordedAt)}${input.createdBy ? ` · ${input.createdBy}` : ""}）`;
}