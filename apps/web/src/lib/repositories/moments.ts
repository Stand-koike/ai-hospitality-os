import { desc, eq } from "drizzle-orm";
import type { MomentCategoryId } from "@/db/schema";
import { guestMoments } from "@/db/schema";
import { getDb } from "@/db/client";
import { newId } from "@/lib/ids";
import { nowIso } from "@/lib/time";
import { isValidCategoryId } from "@/lib/moments/categories";
import { buildAvoidSafetyLines } from "@/lib/repositories/guest-avoid";

const DEFAULT_STAFF_LABEL = "スタッフ";
const MAX_SUMMARY = 500;
const MAX_DETAIL = 500;

export type NewMomentInput = {
  guestId: string;
  categoryId: MomentCategoryId;
  summary: string;
  detail?: string | null;
  presetKey?: string | null;
  occurredAt?: string;
  createdBy?: string | null;
  relatedReservationId?: string | null;
  relatedStayId?: string | null;
  subjectWho?: string | null;
  createdOrigin?: "staff" | "link_auto";
};

export function createGuestMoment(input: NewMomentInput) {
  if (!isValidCategoryId(input.categoryId)) {
    throw new Error("invalid category");
  }
  const summary = input.summary.trim();
  if (!summary || summary.length > MAX_SUMMARY) {
    throw new Error("invalid summary");
  }
  const detail = input.detail?.trim() || null;
  if (detail && detail.length > MAX_DETAIL) {
    throw new Error("invalid detail");
  }

  const db = getDb();
  const recordedAt = nowIso();
  const row = {
    id: newId(),
    guestId: input.guestId,
    categoryId: input.categoryId,
    summary,
    detail,
    presetKey: input.presetKey ?? null,
    occurredAt: input.occurredAt ?? recordedAt,
    recordedAt,
    createdBy: input.createdBy ?? DEFAULT_STAFF_LABEL,
    relatedReservationId: input.relatedReservationId ?? null,
    relatedStayId: input.relatedStayId ?? null,
    supersedesMomentId: null,
    visibility: "normal",
    subjectWho: input.subjectWho?.trim() || null,
    createdOrigin: input.createdOrigin ?? "staff",
    unlinkReview: 0,
  };
  db.insert(guestMoments).values(row).run();
  return row;
}

export function listMomentsForGuest(guestId: string) {
  const db = getDb();
  return db
    .select()
    .from(guestMoments)
    .where(eq(guestMoments.guestId, guestId))
    .orderBy(desc(guestMoments.occurredAt))
    .all()
    .filter((m) => m.visibility === "normal");
}

export function listHiddenMomentsForGuest(guestId: string) {
  const db = getDb();
  return db
    .select()
    .from(guestMoments)
    .where(eq(guestMoments.guestId, guestId))
    .orderBy(desc(guestMoments.occurredAt))
    .all()
    .filter((m) => m.visibility === "hidden");
}

export function setMomentHidden(momentId: string, hidden: boolean) {
  getDb()
    .update(guestMoments)
    .set({ visibility: hidden ? "hidden" : "normal" })
    .where(eq(guestMoments.id, momentId))
    .run();
}

export function listSafetyMoments(guestId: string) {
  const lines = buildAvoidSafetyLines(guestId).filter((l) =>
    l.includes("確認済"),
  );
  return lines.map((line, i) => ({
    id: `avoid-${i}`,
    guestId,
    categoryId: "other" as const,
    summary: line,
    subjectWho: null,
    visibility: "normal" as const,
    unlinkReview: 0 as const,
    occurredAt: nowIso(),
    recordedAt: nowIso(),
    createdBy: null,
    detail: null,
    presetKey: null,
    relatedReservationId: null,
    relatedStayId: null,
    supersedesMomentId: null,
    createdOrigin: "staff" as const,
  }));
}

export function listSuspectedSafety(guestId: string) {
  return listSafetyMoments(guestId);
}

export function formatSafetyLabel(summary: string, subjectWho?: string | null) {
  const who =
    subjectWho && subjectWho !== "本人" ? `（${subjectWho}）` : "";
  if (summary.startsWith("【")) return summary;
  return `【安全】${who}${summary}`;
}

export function listAvoidDislikeMoments(guestId: string) {
  return listMomentsForGuest(guestId).filter(
    (m) => m.unlinkReview === 0 && m.categoryId === "favorite",
  );
}

export function setMomentUnlinkReview(momentId: string, unlinkReview: boolean) {
  getDb()
    .update(guestMoments)
    .set({ unlinkReview: unlinkReview ? 1 : 0 })
    .where(eq(guestMoments.id, momentId))
    .run();
}

export function latestMomentsByCategory(guestId: string) {
  const all = listMomentsForGuest(guestId);
  const map = new Map<MomentCategoryId, (typeof all)[0]>();
  for (const m of all) {
    if (m.unlinkReview === 1 || m.visibility !== "normal") continue;
    if (!map.has(m.categoryId)) {
      map.set(m.categoryId, m);
    }
  }
  return map;
}

export function countDistinctCategoriesWithMoments(guestId: string): number {
  const ids = new Set<MomentCategoryId>();
  for (const m of listMomentsForGuest(guestId)) {
    ids.add(m.categoryId);
  }
  return ids.size;
}

export function totalMomentCount(guestId: string): number {
  return listMomentsForGuest(guestId).filter((m) => m.unlinkReview === 0).length;
}