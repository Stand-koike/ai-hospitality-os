import { listMomentsForGuest } from "@/lib/repositories/moments";
import { listTimelineForGuest } from "@/lib/repositories/timeline";

export function countUnlinkReviewItems(guestId: string): number {
  const moments = listMomentsForGuest(guestId).filter(
    (m) => m.unlinkReview === 1 && m.visibility === "normal",
  ).length;
  const timeline = listTimelineForGuest(guestId).filter(
    (t) => t.unlinkReview === 1,
  ).length;
  return moments + timeline;
}