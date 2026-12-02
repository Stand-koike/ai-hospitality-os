import type { reservations } from "@/db/schema";
import {
  listAvoidDislikeMoments,
  listMomentsForGuest,
  listSafetyMoments,
} from "@/lib/repositories/moments";
import { getPartyByReservationId } from "@/lib/repositories/party";
import { listTimelineForGuest } from "@/lib/repositories/timeline";
import { formatFacilityDateTime } from "@/lib/time/format-facility";

export type PrepRuleDraft = {
  label: string;
  sourceMomentId: string;
  sourceExcerpt: string;
  sortOrder: number;
  tier: "safety" | "primary" | "collapsed";
};

const SIX_MONTHS_MS = 183 * 24 * 60 * 60 * 1000;

function isStale(iso: string): boolean {
  const t = Date.parse(iso);
  return Number.isFinite(t) && Date.now() - t > SIX_MONTHS_MS;
}

function attribution(createdBy: string | null | undefined, occurredAt: string) {
  const who = createdBy?.trim() || "記録者不明";
  return `記録: ${who} · ${formatFacilityDateTime(occurredAt)}`;
}

function normalizeSummaryKey(s: string): string {
  return s
    .replace(/\s+/g, "")
    .replace(/[「」『』"]/g, "")
    .toLowerCase();
}

function splitReservationNoteLines(notes: string | null): string[] {
  if (!notes?.trim()) return [];
  return notes
    .split(/\r?\n/)
    .flatMap((line) => line.split(/[・、]/))
    .map((s) => s.trim())
    .filter((s) => s.length >= 2);
}

function momentLabelForCategory(
  categoryId: string,
  summary: string,
): string {
  switch (categoryId) {
    case "food_drink":
      return `食事で「${summary}」を反映する`;
    case "room_bedding":
      return `客室を「${summary}」に合わせて準備する`;
    case "trip_purpose":
      return `記念日・目的: ${summary}`;
    case "service_style":
      return `接客は「${summary}」を守る`;
    default:
      return summary;
  }
}

export function draftPrepRules(
  guestId: string,
  reservationId: string,
  reservation?: typeof reservations.$inferSelect | null,
): PrepRuleDraft[] {
  const all = listMomentsForGuest(guestId);
  const fallbackMomentId =
    all.find((m) => m.categoryId === "trip_purpose")?.id ??
    all.find((m) => m.categoryId === "food_drink")?.id ??
    all[0]?.id;

  const items: PrepRuleDraft[] = [];
  let order = 0;

  for (const m of listSafetyMoments(guestId)) {
    const stale = isStale(m.occurredAt);
    items.push({
      label: `【安全】${m.summary}${stale ? "（以前の記録）" : ""} — 厨房・客室に必ず伝える`,
      sourceMomentId: m.id,
      sourceExcerpt: `${attribution(m.createdBy, m.occurredAt)} — ${m.summary}`,
      sortOrder: order++,
      tier: "safety",
    });
  }

  const primaryCandidates: PrepRuleDraft[] = [];

  for (const m of listAvoidDislikeMoments(guestId)) {
    primaryCandidates.push({
      label: `夕食・提供で「${m.summary}」を出さない（厨房に伝える）`,
      sourceMomentId: m.id,
      sourceExcerpt: attribution(m.createdBy, m.occurredAt),
      sortOrder: 0,
      tier: "primary",
    });
  }

  for (const m of all) {
    if (
      m.categoryId === "food_drink" ||
      m.categoryId === "room_bedding" ||
      m.categoryId === "service_style" ||
      (m.categoryId === "trip_purpose" && /記念日|お祝い/.test(m.summary))
    ) {
      primaryCandidates.push({
        label: momentLabelForCategory(m.categoryId, m.summary),
        sourceMomentId: m.id,
        sourceExcerpt: attribution(m.createdBy, m.occurredAt),
        sortOrder: 0,
        tier: "primary",
      });
    }
  }

  for (const line of splitReservationNoteLines(reservation?.notes ?? null)) {
    if (!fallbackMomentId) continue;
    primaryCandidates.push({
      label: `予約メモの要望: ${line.slice(0, 100)}`,
      sourceMomentId: fallbackMomentId,
      sourceExcerpt: `予約メモ · ${line.slice(0, 120)}`,
      sortOrder: 0,
      tier: "primary",
    });
  }

  for (const t of listTimelineForGuest(guestId)) {
    const body = t.body.trim();
    if (body.length < 4 || !fallbackMomentId) continue;
    primaryCandidates.push({
      label: `申し送りメモより: ${body.slice(0, 80)}`,
      sourceMomentId: fallbackMomentId,
      sourceExcerpt: attribution(t.createdBy, t.occurredAt),
      sortOrder: 0,
      tier: "primary",
    });
  }

  const seenNorm = new Set<string>();
  const dedupedPrimary: PrepRuleDraft[] = [];
  for (const p of primaryCandidates) {
    const key = normalizeSummaryKey(p.label);
    if (seenNorm.has(key)) continue;
    seenNorm.add(key);
    dedupedPrimary.push({ ...p, sortOrder: order++ });
  }

  const safetyCount = items.length;
  const visiblePrimary = dedupedPrimary.slice(0, 3);
  const overflow = dedupedPrimary.slice(3);
  items.push(...visiblePrimary);
  if (overflow.length > 0 && fallbackMomentId) {
    items.push({
      label: `【折りたたみ】あと ${overflow.length} 件の準備メモ`,
      sourceMomentId: fallbackMomentId,
      sourceExcerpt: overflow.map((o) => o.label).join(" / "),
      sortOrder: order++,
      tier: "collapsed",
    });
  }

  const party = getPartyByReservationId(reservationId);
  const companion = all.find((m) => m.categoryId === "companions");
  if (party && (party.childrenCount > 0 || party.adultsCount > 1) && companion) {
    const dated = formatFacilityDateTime(companion.occurredAt);
    items.push({
      label: `今回の同行構成を確認（子ども${party.childrenCount}名）— ${companion.summary}`,
      sourceMomentId: companion.id,
      sourceExcerpt: `${dated} · ${attribution(companion.createdBy, companion.occurredAt)}`,
      sortOrder: order++,
      tier: companion && isStale(companion.occurredAt) ? "primary" : "primary",
    });
  }

  void safetyCount;
  return items;
}