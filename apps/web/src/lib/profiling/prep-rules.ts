import type { reservations } from "@/db/schema";
import { getGuestById } from "@/lib/repositories/guests";
import {
  listAvoidDislikeMoments,
  listMomentsForGuest,
  listSafetyMoments,
} from "@/lib/repositories/moments";
import { getPartyByReservationId } from "@/lib/repositories/party";

export type PrepRuleDraft = {
  label: string;
  sourceMomentId: string;
  sourceExcerpt: string;
  sortOrder: number;
};

const SIX_MONTHS_MS = 183 * 24 * 60 * 60 * 1000;

function isStale(iso: string): boolean {
  const t = Date.parse(iso);
  return Number.isFinite(t) && Date.now() - t > SIX_MONTHS_MS;
}

function anniversaryFromNotes(notes: string | null): string | null {
  if (!notes) return null;
  if (/記念日|誕生日|お祝い|アニバーサリー/.test(notes)) return notes.trim();
  return null;
}

export function draftPrepRules(
  guestId: string,
  reservationId: string,
  reservation?: typeof reservations.$inferSelect | null,
): PrepRuleDraft[] {
  const guest = getGuestById(guestId);
  const who = guest?.preferredCallName?.trim() || guest?.displayName || "お客様";
  const items: PrepRuleDraft[] = [];
  let order = 0;

  for (const m of listSafetyMoments(guestId)) {
    const stale = isStale(m.occurredAt);
    items.push({
      label: `【安全】${who}の${m.summary}${stale ? "（以前の記録）" : ""} — 厨房・客室に必ず伝える`,
      sourceMomentId: m.id,
      sourceExcerpt: m.summary,
      sortOrder: order++,
    });
  }

  for (const m of listAvoidDislikeMoments(guestId)) {
    items.push({
      label: `夕食・提供で「${m.summary}」を出さない（厨房に伝える）`,
      sourceMomentId: m.id,
      sourceExcerpt: m.summary,
      sortOrder: order++,
    });
  }

  const all = listMomentsForGuest(guestId);
  for (const m of all) {
    if (m.categoryId === "food_drink") {
      items.push({
        label: `食事で「${m.summary}」を反映する`,
        sourceMomentId: m.id,
        sourceExcerpt: m.summary,
        sortOrder: order++,
      });
    }
    if (m.categoryId === "room_bedding") {
      items.push({
        label: `客室を「${m.summary}」に合わせて準備する`,
        sourceMomentId: m.id,
        sourceExcerpt: m.summary,
        sortOrder: order++,
      });
    }
    if (m.categoryId === "trip_purpose" && /記念日|お祝い/.test(m.summary)) {
      items.push({
        label: `記念日対応: ${m.summary}（館内で一声かける）`,
        sourceMomentId: m.id,
        sourceExcerpt: m.summary,
        sortOrder: order++,
      });
    }
    if (m.categoryId === "service_style") {
      items.push({
        label: `接客は「${m.summary}」を守る`,
        sourceMomentId: m.id,
        sourceExcerpt: m.summary,
        sortOrder: order++,
      });
    }
  }

  const party = getPartyByReservationId(reservationId);
  if (party && party.childrenCount > 0) {
    const comp = all.find((m) => m.categoryId === "companions");
    const source = comp ?? all.find((m) => m.categoryId === "companions");
    if (source) {
      items.push({
        label: `今回の同行構成を確認（子ども${party.childrenCount}名）— ${source.summary}`,
        sourceMomentId: source.id,
        sourceExcerpt: source.summary,
        sortOrder: order++,
      });
    }
  }

  const res = reservation ?? null;
  const ann = anniversaryFromNotes(res?.notes ?? null);
  if (ann) {
    const tp = all.find((m) => m.categoryId === "trip_purpose");
    const momentId = tp?.id ?? all[0]?.id;
    if (momentId) {
      items.push({
        label: `予約メモの要望に対応する: ${ann.slice(0, 80)}`,
        sourceMomentId: momentId,
        sourceExcerpt: ann.slice(0, 120),
        sortOrder: order++,
      });
    }
  }

  const seen = new Set<string>();
  return items.filter((i) => {
    if (seen.has(i.sourceMomentId + i.label)) return false;
    seen.add(i.sourceMomentId + i.label);
    return true;
  });
}