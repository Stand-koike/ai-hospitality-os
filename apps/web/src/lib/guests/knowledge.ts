import { getCategoryDef, MOMENT_CATEGORIES } from "@/lib/moments/categories";
import { listMomentsForGuest } from "@/lib/repositories/moments";

const KNOWLEDGE_CATEGORY_IDS = new Set(
  MOMENT_CATEGORIES.filter((c) => c.id !== "caution").map((c) => c.id),
);

export type KnowledgeItem = {
  id: string;
  categoryId: string;
  categoryLabel: string;
  summary: string;
  recordedAt: string;
  createdBy: string | null;
  relatedReservationId: string | null;
};

export type KnowledgeGroup = {
  categoryId: string;
  categoryLabel: string;
  items: KnowledgeItem[];
};

/** お客様マスター：カテゴリ別にまとめた個人ナレッジ */
export function buildGuestKnowledge(guestId: string): KnowledgeGroup[] {
  const moments = listMomentsForGuest(guestId).filter(
    (m) => m.visibility === "normal" && m.unlinkReview === 0,
  );
  const byCategory = new Map<string, KnowledgeItem[]>();
  for (const m of moments) {
    if (!KNOWLEDGE_CATEGORY_IDS.has(m.categoryId)) continue;
    const item: KnowledgeItem = {
      id: m.id,
      categoryId: m.categoryId,
      categoryLabel: getCategoryDef(m.categoryId)?.label ?? m.categoryId,
      summary: m.summary,
      recordedAt: m.recordedAt,
      createdBy: m.createdBy,
      relatedReservationId: m.relatedReservationId,
    };
    const bucket = byCategory.get(m.categoryId) ?? [];
    bucket.push(item);
    byCategory.set(m.categoryId, bucket);
  }
  return MOMENT_CATEGORIES.filter(
    (c) => c.id !== "caution" && byCategory.has(c.id),
  ).map((c) => ({
    categoryId: c.id,
    categoryLabel: c.label,
    items: (byCategory.get(c.id) ?? []).sort((a, b) =>
      b.recordedAt.localeCompare(a.recordedAt),
    ),
  }));
}
