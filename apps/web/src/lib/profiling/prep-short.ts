import { buildCompactAvoidLine } from "@/lib/repositories/guest-avoid";
import { priorRecordsPrepLine } from "@/lib/guests/prior-records";
import { getCategoryDef } from "@/lib/moments/categories";
import { listMomentsForGuest } from "@/lib/repositories/moments";
import { getFacilityToday } from "@/lib/brief/timezone";

export type ShortPrepBlock = {
  avoidLine: string | null;
  lastNoteLine: string | null;
  priorRecordsLine: string;
};

/** 準備リスト: 避けたい → 前回の一言 → 記録一覧 */
export function buildShortPrep(guestId: string): ShortPrepBlock {
  const avoidLine = buildCompactAvoidLine(guestId);
  const today = getFacilityToday();
  const past = listMomentsForGuest(guestId)
    .filter((m) => m.visibility !== "hidden" && m.occurredAt < today)
    .sort((a, b) => b.occurredAt.localeCompare(a.occurredAt))[0];
  const lastNoteLine = past
    ? `前回の一言（${getCategoryDef(past.categoryId)?.label ?? "記録"}）: ${past.summary}`
    : null;
  const priorRecordsLine = priorRecordsPrepLine(guestId);
  return { avoidLine, lastNoteLine, priorRecordsLine };
}