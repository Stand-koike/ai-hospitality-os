import type { reservations } from "@/db/schema";
import {
  formatSafetyLabel,
  listAvoidDislikeMoments,
  listMomentsForGuest,
  listSafetyMoments,
} from "@/lib/repositories/moments";
import { getPartyByReservationId } from "@/lib/repositories/party";
import { listHandoffForGuest } from "@/lib/repositories/handoff";
import { listTimelineForGuest } from "@/lib/repositories/timeline";
import {
  allergySuspectLine,
  avoidDislikeConfirmPrepLabel,
  dietaryRestrictionConfirmLabel,
  extractAvoidFoodLabel,
  healthAllergySuspectLine,
  isExactAllergyNegationOnly,
  isSafetyMoment,
  safetyLineForFreeMemo,
  unlinkReviewDisplay,
  unlinkReviewDisplayForTimelineBody,
} from "@/lib/moments/safety";
import {
  duplicatePeerSafetyConfirmMeta,
  duplicatePeerSafetyContentLine,
} from "@/lib/resolution/duplicate-guest-hints";
import { safetyHighlightLines } from "@/lib/guests/safety-highlights";
import { formatFacilityDateTime } from "@/lib/time/format-facility";
import {
  normalizePrepDedupeKey,
  prepSafetyRank,
} from "@/lib/profiling/prep-label-rank";

const SAFETY_MIRROR_SOURCE = "safety-mirror";
export const PEER_SAFETY_CONTENT_SOURCE = "peer-safety-content";
export const PEER_SAFETY_CONFIRM_SOURCE = "peer-safety-confirm";

export const RESERVATION_NOTE_SOURCE = "reservation-note";
export const HANDOFF_NOTE_SOURCE = "handoff-note";
export const TIMELINE_NOTE_SOURCE = "timeline-note";
export const COLLAPSE_SOURCE = "prep-collapse";

export type PrepRuleDraft = {
  label: string;
  sourceMomentId: string;
  sourceExcerpt: string;
  sortOrder: number;
  tier: "safety" | "memo" | "handoff" | "timeline" | "primary" | "collapsed";
  collapseChild?: boolean;
};

const CHANNEL_ONLY = /^(ota\s*カナのみ|楽天|公式のみ|booking|予約サイト)/i;
const SMOKING_ROOM = /喫煙禁止|禁煙|分煙/;

function normalizeSummaryKey(s: string): string {
  return s
    .replace(/\s+/g, "")
    .replace(/[「」『』"]/g, "")
    .replace(/好き|より|が好み/g, "")
    .toLowerCase();
}

function splitReservationNoteLines(notes: string | null): string[] {
  if (!notes?.trim()) return [];
  return notes
    .split(/\r?\n/)
    .flatMap((line) => line.split(/[・、]/))
    .map((s) => s.trim())
    .filter((s) => s.length >= 2 && !CHANNEL_ONLY.test(s));
}

function attribution(createdBy: string | null | undefined, occurredAt: string) {
  const who = createdBy?.trim() || "記録者不明";
  return `記録: ${who} · ${formatFacilityDateTime(occurredAt)}`;
}

function momentPrimaryLabel(m: { categoryId: string; summary: string }) {
  if (SMOKING_ROOM.test(m.summary)) {
    return `客室を「${m.summary}」に合わせる`;
  }
  if (m.categoryId === "food_drink") {
    return `食事で「${m.summary}」を反映する`;
  }
  if (m.categoryId === "room_bedding") {
    return `客室で「${m.summary}」`;
  }
  if (m.categoryId === "service_style") {
    return `接客は「${m.summary}」を守る`;
  }
  if (m.categoryId === "trip_purpose") {
    return `記念日・目的: ${m.summary}`;
  }
  return m.summary;
}

export function draftPrepRules(
  guestId: string,
  reservationId: string,
  reservation?: typeof reservations.$inferSelect | null,
): PrepRuleDraft[] {
  const allMoments = listMomentsForGuest(guestId);
  const all = allMoments.filter((m) => m.unlinkReview === 0);
  const noteText = reservation?.notes ?? "";
  const items: PrepRuleDraft[] = [];
  const avoidConfirmMomentIds = new Set<string>();
  let order = 0;

  const peerContent = duplicatePeerSafetyContentLine(guestId);
  if (peerContent) {
    items.push({
      label: peerContent,
      sourceMomentId: PEER_SAFETY_CONTENT_SOURCE,
      sourceExcerpt: "同名別登録（連絡先完全一致）",
      sortOrder: order++,
      tier: "safety",
    });
  }
  const peerConfirm = duplicatePeerSafetyConfirmMeta(guestId);
  if (peerConfirm) {
    items.push({
      label: peerConfirm.label,
      sourceMomentId: PEER_SAFETY_CONFIRM_SOURCE,
      sourceExcerpt: peerConfirm.sourceExcerpt,
      sortOrder: order++,
      tier: "safety",
    });
  }

  for (const m of listSafetyMoments(guestId)) {
    items.push({
      label: `${formatSafetyLabel(m.summary, m.subjectWho)} — 厨房・客室に必ず伝える`,
      sourceMomentId: m.id,
      sourceExcerpt: attribution(m.createdBy, m.occurredAt),
      sortOrder: order++,
      tier: "safety",
    });
  }
  for (const m of all) {
    if (m.categoryId === "health_allergy") {
      const hSuspect = healthAllergySuspectLine(m);
      if (hSuspect) {
        items.push({
          label: `${hSuspect} — 厨房・客室に必ず伝える`,
          sourceMomentId: m.id,
          sourceExcerpt: attribution(m.createdBy, m.occurredAt),
          sortOrder: order++,
          tier: "safety",
        });
        continue;
      }
      const dietary = dietaryRestrictionConfirmLabel(m.summary);
      if (dietary && !isSafetyMoment(m)) {
        items.push({
          label: `${dietary} — 厨房・客室に必ず伝える`,
          sourceMomentId: m.id,
          sourceExcerpt: attribution(m.createdBy, m.occurredAt),
          sortOrder: order++,
          tier: "safety",
        });
        continue;
      }
    }
    if (m.categoryId === "avoid_dislikes") {
      const avoidConfirm = avoidDislikeConfirmPrepLabel(m);
      if (avoidConfirm) {
        avoidConfirmMomentIds.add(m.id);
        items.push({
          label: `${avoidConfirm} — 厨房・客室に必ず伝える`,
          sourceMomentId: m.id,
          sourceExcerpt: attribution(m.createdBy, m.occurredAt),
          sortOrder: order++,
          tier: "safety",
        });
        continue;
      }
    }
    const suspect = allergySuspectLine(m);
    if (!suspect) continue;
    items.push({
      label: `${suspect} — 厨房・客室に必ず伝える`,
      sourceMomentId: m.id,
      sourceExcerpt: attribution(m.createdBy, m.occurredAt),
      sortOrder: order++,
      tier: "safety",
    });
  }

  const tripMoments = all.filter(
    (m) => m.categoryId === "trip_purpose" && /記念日|お祝い/.test(m.summary),
  );
  const mergedAnniversary = new Set<string>();

  for (const line of splitReservationNoteLines(reservation?.notes ?? null)) {
    const ann = tripMoments.find((t) => {
      const head = t.summary.slice(0, 8);
      if (line.includes(head)) return true;
      const key = head.replace(/\s/g, "");
      const lineKey = line.replace(/\s/g, "");
      return key.length >= 3 && lineKey.includes(key);
    });
    if (ann) {
      mergedAnniversary.add(ann.id);
      items.push({
        label: `記念日・目的: ${ann.summary}`,
        sourceMomentId: ann.id,
        sourceExcerpt: `予約メモ · ${line}`,
        sortOrder: order++,
        tier: "memo",
      });
      continue;
    }
    items.push({
      label: `予約メモ: ${line.slice(0, 120)}`,
      sourceMomentId: RESERVATION_NOTE_SOURCE,
      sourceExcerpt: `予約メモ · ${line}`,
      sortOrder: order++,
      tier: "memo",
    });
  }

  const handoffs = listHandoffForGuest(guestId).filter(
    (h) => !h.reservationId || h.reservationId === reservationId,
  );
  for (const h of handoffs) {
    items.push({
      label: `申し送り: ${h.body.slice(0, 100)}`,
      sourceMomentId: HANDOFF_NOTE_SOURCE,
      sourceExcerpt: attribution(h.createdBy, h.recordedAt),
      sortOrder: order++,
      tier: "handoff",
    });
  }

  for (const t of listTimelineForGuest(guestId)) {
    const body = t.body.trim();
    if (body.length < 4 || t.visibility === "hidden") continue;
    if (t.unlinkReview === 1) {
      const d = unlinkReviewDisplayForTimelineBody(body);
      if (!d.kitchenSuffix && !d.safetyBoxLine) continue;
      const kitchen = d.kitchenSuffix ? " — 厨房・客室に必ず伝える" : "";
      items.push({
        label: `${d.prepLabel}${kitchen}`,
        sourceMomentId: t.id,
        sourceExcerpt: attribution(t.createdBy, t.occurredAt),
        sortOrder: order++,
        tier: d.tier === "neutral" ? "timeline" : "safety",
      });
      continue;
    }
    const memoSafety = safetyLineForFreeMemo(body);
    if (memoSafety) {
      items.push({
        label: `${memoSafety} — 厨房・客室に必ず伝える`,
        sourceMomentId: t.id,
        sourceExcerpt: attribution(t.createdBy, t.occurredAt),
        sortOrder: order++,
        tier: "safety",
      });
      continue;
    }
    if (isExactAllergyNegationOnly(body)) continue;
    const timelineSuspect = allergySuspectLine({
      categoryId: "other_notable",
      summary: body,
      visibility: "normal",
      unlinkReview: 0,
      subjectWho: null,
    } as (typeof allMoments)[0]);
    if (timelineSuspect) {
      items.push({
        label: `${timelineSuspect} — 厨房・客室に必ず伝える`,
        sourceMomentId: t.id,
        sourceExcerpt: attribution(t.createdBy, t.occurredAt),
        sortOrder: order++,
        tier: "safety",
      });
      continue;
    }
    if (isExactAllergyNegationOnly(body)) continue;
    items.push({
      label: `メモより: ${body.slice(0, 100)}`,
      sourceMomentId: TIMELINE_NOTE_SOURCE,
      sourceExcerpt: attribution(t.createdBy, t.occurredAt),
      sortOrder: order++,
      tier: "timeline",
    });
  }

  for (const m of allMoments.filter((x) => x.unlinkReview === 1)) {
    const d = unlinkReviewDisplay(m);
    if (!d) continue;
    if (d.tier === "neutral") continue;
    const kitchen = d.kitchenSuffix ? " — 厨房・客室に必ず伝える" : "";
    items.push({
      label: `${d.prepLabel}${kitchen}`,
      sourceMomentId: m.id,
      sourceExcerpt: attribution(m.createdBy, m.occurredAt),
      sortOrder: order++,
      tier: "safety",
    });
  }

  const party = getPartyByReservationId(reservationId);
  const partyCollapsed = Boolean(party && party.childrenCount > 0);
  const collapsedCompanionIds = new Set<string>();
  if (partyCollapsed) {
    for (const m of allMoments) {
      if (
        m.categoryId === "companions" ||
        /ベビーベッド|取り分け|ストローカップ|同行メモ/.test(m.summary)
      ) {
        collapsedCompanionIds.add(m.id);
      }
    }
  }

  const primaryPool: PrepRuleDraft[] = [];

  const safetyIds = new Set(listSafetyMoments(guestId).map((m) => m.id));

  for (const m of listAvoidDislikeMoments(guestId)) {
    if (safetyIds.has(m.id)) continue;
    if (m.unlinkReview === 1) continue;
    if (isExactAllergyNegationOnly(m.summary)) continue;
    if (avoidConfirmMomentIds.has(m.id) || avoidDislikeConfirmPrepLabel(m)) {
      continue;
    }
    const food = extractAvoidFoodLabel(m.summary);
    primaryPool.push({
      label: `提供で「${food}」を出さない`,
      sourceMomentId: m.id,
      sourceExcerpt: attribution(m.createdBy, m.occurredAt),
      sortOrder: 0,
      tier: "primary",
    });
  }

  for (const m of all) {
    if (partyCollapsed && collapsedCompanionIds.has(m.id)) continue;
    if (isSafetyMoment(m) || allergySuspectLine(m)) continue;
    if (
      m.categoryId === "food_drink" ||
      m.categoryId === "room_bedding" ||
      m.categoryId === "service_style" ||
      (m.categoryId === "trip_purpose" &&
        /記念日|お祝い/.test(m.summary) &&
        !mergedAnniversary.has(m.id) &&
        !noteText.includes(m.summary.slice(0, 8)))
    ) {
      if (
        m.categoryId === "food_drink" &&
        SMOKING_ROOM.test(m.summary) &&
        !/食事|料理|朝食|夕食/.test(m.summary)
      ) {
        primaryPool.push({
          label: momentPrimaryLabel(m),
          sourceMomentId: m.id,
          sourceExcerpt: attribution(m.createdBy, m.occurredAt),
          sortOrder: 0,
          tier: "primary",
        });
        continue;
      }
      if (m.categoryId === "food_drink" && SMOKING_ROOM.test(m.summary)) continue;
      primaryPool.push({
        label: momentPrimaryLabel(m),
        sourceMomentId: m.id,
        sourceExcerpt: attribution(m.createdBy, m.occurredAt),
        sortOrder: 0,
        tier: "primary",
      });
    }
    if (m.categoryId === "companions" && !partyCollapsed) {
      const dated = formatFacilityDateTime(m.occurredAt);
      primaryPool.push({
        label: `同行メモ（${dated}）: ${m.summary}`,
        sourceMomentId: m.id,
        sourceExcerpt: attribution(m.createdBy, m.occurredAt),
        sortOrder: 0,
        tier: "primary",
      });
    }
  }

  const seen = new Set<string>();
  const deduped: PrepRuleDraft[] = [];
  for (const p of primaryPool) {
    const key = normalizeSummaryKey(p.label);
    if (seen.has(key)) continue;
    seen.add(key);
    deduped.push({ ...p, sortOrder: order++ });
  }

  const top = deduped.slice(0, 3);
  const rest = deduped.slice(3);
  items.push(...top);
  if (rest.length > 0) {
    items.push({
      label: `ほか ${rest.length} 件`,
      sourceMomentId: COLLAPSE_SOURCE,
      sourceExcerpt: rest.map((r) => r.label).join(" / "),
      sortOrder: order++,
      tier: "collapsed",
    });
    for (const r of rest) {
      items.push({
        ...r,
        sortOrder: order++,
        tier: "primary",
        collapseChild: true,
      });
    }
  }

  if (partyCollapsed && party) {
    const dated = formatFacilityDateTime(new Date().toISOString());
    const cribNote = all.find((m) =>
      /ベビーベッド|取り分け|ストローカップ|同行/.test(m.summary),
    );
    const bits = [`子ども${party.childrenCount}名`];
    if (cribNote) bits.push(cribNote.summary.slice(0, 32));
    items.push({
      label: `今回の同行構成を確認（${bits.join(" · ")} · ${dated}）`,
      sourceMomentId: cribNote?.id ?? RESERVATION_NOTE_SOURCE,
      sourceExcerpt: dated,
      sortOrder: order++,
      tier: "primary",
    });
  }

  for (const line of safetyHighlightLines(guestId)) {
    if (line.startsWith("別の記録にも")) continue;
    if (line.includes("同名の別記録に安全情報あり")) continue;
    const short = line.slice(0, 16);
    if (items.some((i) => i.label.includes(short))) continue;
    const kitchen = line.includes("【安全】") || line.startsWith("要確認");
    items.push({
      label: kitchen ? `${line} — 厨房・客室に必ず伝える` : line,
      sourceMomentId: SAFETY_MIRROR_SOURCE,
      sourceExcerpt: "安全上の注意と同期",
      sortOrder: order++,
      tier: kitchen ? "safety" : "memo",
    });
  }

  const safetyTextSeen = new Set<string>();
  const dedupedItems: PrepRuleDraft[] = [];
  for (const it of items) {
    if (it.label.includes("【安全】")) {
      const key = normalizePrepDedupeKey(it.label);
      if (safetyTextSeen.has(key)) continue;
      safetyTextSeen.add(key);
    }
    dedupedItems.push(it);
  }

  const sorted = [...dedupedItems].sort(
    (a, b) =>
      prepSafetyRank(a.label) - prepSafetyRank(b.label) ||
      a.sortOrder - b.sortOrder,
  );
  return sorted.map((p, i) => ({ ...p, sortOrder: i }));
}