"use client";

import type { MomentCategoryDef } from "@/lib/moments/categories";
import { QuickCapture } from "./quick-capture";

type Props = {
  guestId: string;
  relatedReservationId: string | null;
  categories: MomentCategoryDef[];
  recordedPresetKeys?: string[];
};

export function MobileQuickCapture({
  guestId,
  relatedReservationId,
  categories,
  recordedPresetKeys,
}: Props) {
  return (
    <QuickCapture
      guestId={guestId}
      relatedReservationId={relatedReservationId}
      categories={categories}
      recordedPresetKeys={recordedPresetKeys}
    />
  );
}
