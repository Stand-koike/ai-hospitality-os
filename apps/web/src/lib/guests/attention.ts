import { formatFacilityDate } from "@/lib/time/format-facility";
import { listMomentsForGuest } from "@/lib/repositories/moments";
import { avoidItemLabel } from "@/lib/avoid/catalog";
import { listDisplayAvoidances } from "@/lib/repositories/guest-avoid";
import { listAllergyMomentsForGuest } from "./allergy-moments";
import {
  duplicatePeerSafetyConfirmMeta,
  duplicatePeerSafetyContentLine,
} from "@/lib/resolution/duplicate-guest-hints";

export type FoodAttentionItem = {
  kind: "food";
  id: string;
  label: string;
  allergyConfirmed: boolean;
  subjectWho: string | null;
  /** カテゴリ付き記録から出した場合は元のカテゴリ名（避けたいもの登録は null） */
  sourceCategoryLabel?: string | null;
};

export type CautionAttentionItem = {
  kind: "caution";
  id: string;
  summary: string;
  recordedAt: string;
  createdBy: string | null;
  recordedOn: string;
};

export type MetaAttentionLine = {
  kind: "meta";
  id: string;
  text: string;
};

export type GuestAttention = {
  food: FoodAttentionItem[];
  caution: CautionAttentionItem[];
  meta: MetaAttentionLine[];
  hasAny: boolean;
  /** 食べられない・避けたいものが未確認（登録がない、または否定文のみ） */
  avoidUnconfirmed: boolean;
};

/** 接客で認識すべき NG（食事チップ＋注意・NG 記録＋同名警告） */
export function buildGuestAttention(guestId: string): GuestAttention {
  const allergyMoments = listAllergyMomentsForGuest(guestId);
  const allergyMomentIds = new Set(allergyMoments.map((m) => m.id));
  const food: FoodAttentionItem[] = [
    ...listDisplayAvoidances(guestId)
      .sort(
        (a, b) =>
          b.allergyConfirmed - a.allergyConfirmed ||
          b.recordedAt.localeCompare(a.recordedAt),
      )
      .map(
        (r): FoodAttentionItem => ({
          kind: "food",
          id: r.id,
          label: avoidItemLabel(r.itemCode ?? "other", r.otherText),
          allergyConfirmed: r.allergyConfirmed === 1,
          subjectWho: r.subjectWho,
          sourceCategoryLabel: null,
        }),
      ),
    // どのカテゴリに書かれていても、アレルギーの語がある記録は
    // 「食べられない・避けたいもの」として出す（確認済みにはしない）。
    ...allergyMoments.map(
      (m): FoodAttentionItem => ({
        kind: "food",
        id: `moment:${m.id}`,
        label: m.summary,
        allergyConfirmed: false,
        subjectWho: m.subjectWho,
        sourceCategoryLabel: m.categoryLabel,
      }),
    ),
  ];

  const caution = listMomentsForGuest(guestId)
    .filter(
      (m) =>
        m.categoryId === "caution" &&
        m.visibility === "normal" &&
        m.unlinkReview === 0 &&
        !allergyMomentIds.has(m.id),
    )
    .sort((a, b) => b.recordedAt.localeCompare(a.recordedAt))
    .map(
      (m): CautionAttentionItem => ({
        kind: "caution",
        id: m.id,
        summary: m.summary,
        recordedAt: m.recordedAt,
        createdBy: m.createdBy,
        recordedOn: formatFacilityDate(m.recordedAt),
      }),
    );

  const meta: MetaAttentionLine[] = [];
  const peerContent = duplicatePeerSafetyContentLine(guestId);
  if (peerContent) {
    meta.push({ kind: "meta", id: "peer-content", text: peerContent });
  }
  const peerConfirm = duplicatePeerSafetyConfirmMeta(guestId);
  if (peerConfirm) {
    meta.push({ kind: "meta", id: "peer-confirm", text: peerConfirm.label });
  }

  return {
    food,
    caution,
    meta,
    hasAny: food.length > 0 || caution.length > 0 || meta.length > 0,
    avoidUnconfirmed: food.length === 0,
  };
}