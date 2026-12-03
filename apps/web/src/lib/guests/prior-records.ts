import { getFacilityToday } from "@/lib/brief/timezone";
import { getCategoryDef } from "@/lib/moments/categories";
import { listMomentsForGuest } from "@/lib/repositories/moments";
import { buildGuestSummary } from "@/lib/guests/summary";
import { buildCompactAvoidLine } from "@/lib/repositories/guest-avoid";

export const PRIOR_RECORDS_MAX_LINES = 8;

export type PriorRecordCitation = {
  categoryId: string;
  categoryLabel: string;
  excerpt: string;
  recordedAt: string;
};

export type PriorGuestRecords = {
  phaseLabel: string;
  avoidLine: string | null;
  lastNoteLine: string | null;
  citations: PriorRecordCitation[];
  text: string;
};

const INTERNAL_CODE_RE = /\b(?:ebi|kani|komugi|item_code|allergen_code)\b/i;

function resolvePhaseLabel(
  today: string,
  checkIn: string | null,
  checkOut: string | null,
): string {
  if (!checkIn) return "本日の接客";
  if (today === checkIn) return "到着日";
  if (checkOut && today === checkOut) return "出発日";
  if (checkOut && today > checkIn && today < checkOut) {
    return "滞在中";
  }
  if (today < checkIn) return "到着前";
  return "本日の接客";
}

function assertNoInternalCodes(text: string) {
  if (INTERNAL_CODE_RE.test(text)) {
    throw new Error("internal_code_leak");
  }
}

function buildLastNoteLine(guestId: string, today: string): string | null {
  const past = listMomentsForGuest(guestId)
    .filter((m) => m.visibility !== "hidden" && m.occurredAt < today)
    .sort((a, b) => b.occurredAt.localeCompare(a.occurredAt))[0];
  if (!past) return null;
  const label = getCategoryDef(past.categoryId)?.label ?? "記録";
  return `前回の一言（${label}）: ${past.summary}`;
}

function listRecordCitations(
  guestId: string,
  limit = PRIOR_RECORDS_MAX_LINES,
): PriorRecordCitation[] {
  return listMomentsForGuest(guestId)
    .filter((m) => m.visibility !== "hidden")
    .sort((a, b) => b.occurredAt.localeCompare(a.occurredAt))
    .slice(0, limit)
    .map((m) => ({
      categoryId: m.categoryId,
      categoryLabel: getCategoryDef(m.categoryId)?.label ?? "記録",
      excerpt: m.summary.trim(),
      recordedAt: m.recordedAt,
    }));
}

/** カテゴリごとに並べ、カテゴリ内は新しい順 */
function groupedPlainLines(citations: PriorRecordCitation[]): string[] {
  const byCategory = new Map<string, PriorRecordCitation[]>();
  for (const c of citations) {
    const bucket = byCategory.get(c.categoryId) ?? [];
    bucket.push(c);
    byCategory.set(c.categoryId, bucket);
  }
  const groups = [...byCategory.entries()].sort((a, b) => {
    const aNewest = a[1][0]?.recordedAt ?? "";
    const bNewest = b[1][0]?.recordedAt ?? "";
    return bNewest.localeCompare(aNewest);
  });
  const lines: string[] = [];
  for (const [, items] of groups) {
    const label = items[0]?.categoryLabel ?? "記録";
    for (const item of items) {
      lines.push(`${label}: ${item.excerpt}`);
    }
  }
  return lines;
}

/** 食事制限 → 前回の一言 → 記録一覧（生成文なし） */
export function buildPriorGuestRecords(
  guestId: string,
  today = getFacilityToday(),
): PriorGuestRecords {
  const reservation = buildGuestSummary(guestId)?.currentReservation ?? null;
  const phaseLabel = resolvePhaseLabel(
    today,
    reservation?.checkInDate ?? null,
    reservation?.checkOutDate ?? null,
  );

  const avoidLine = buildCompactAvoidLine(guestId);
  const lastNoteLine = buildLastNoteLine(guestId, today);
  const citations = listRecordCitations(guestId);
  const recordLines = groupedPlainLines(citations);

  const body: string[] = [];
  if (avoidLine) body.push(avoidLine);
  if (lastNoteLine) body.push(lastNoteLine);
  if (recordLines.length === 0) {
    if (!avoidLine && !lastNoteLine) {
      body.push("記録: まだありません");
    }
  } else {
    body.push(...recordLines);
  }

  const text = body.join("\n");
  assertNoInternalCodes(text);

  return {
    phaseLabel,
    avoidLine,
    lastNoteLine,
    citations,
    text,
  };
}

/** 準備リスト用（記録部分のみ。1行に圧縮） */
export function priorRecordsPrepLine(guestId: string): string {
  const citations = listRecordCitations(guestId);
  if (citations.length === 0) return "記録: まだありません";
  return groupedPlainLines(citations)
    .slice(0, 4)
    .join(" / ");
}