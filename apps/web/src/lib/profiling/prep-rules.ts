import { getPartyByReservationId } from "@/lib/repositories/party";
import { latestMomentsByCategory } from "@/lib/repositories/moments";

export type PrepRuleDraft = {
  label: string;
  sourceMomentId: string;
  sourceExcerpt: string;
  sortOrder: number;
};

export function draftPrepRules(
  guestId: string,
  reservationId: string,
): PrepRuleDraft[] {
  const latest = latestMomentsByCategory(guestId);
  const items: PrepRuleDraft[] = [];
  let order = 0;

  const avoid = latest.get("avoid_dislikes");
  if (avoid) {
    items.push({
      label: `提供しない・配慮: ${avoid.summary}`,
      sourceMomentId: avoid.id,
      sourceExcerpt: avoid.summary,
      sortOrder: order++,
    });
  }

  const food = latest.get("food_drink");
  if (food) {
    items.push({
      label: `食事の好みを反映: ${food.summary}`,
      sourceMomentId: food.id,
      sourceExcerpt: food.summary,
      sortOrder: order++,
    });
  }

  const room = latest.get("room_bedding");
  if (room) {
    items.push({
      label: `客室準備: ${room.summary}`,
      sourceMomentId: room.id,
      sourceExcerpt: room.summary,
      sortOrder: order++,
    });
  }

  const party = getPartyByReservationId(reservationId);
  const comp = latest.get("companions");
  if (party && party.childrenCount > 0 && comp) {
    items.push({
      label: `子ども ${party.childrenCount} 名 — ${comp.summary}`,
      sourceMomentId: comp.id,
      sourceExcerpt: comp.summary,
      sortOrder: order++,
    });
  }

  const service = latest.get("service_style");
  if (service) {
    items.push({
      label: `接客スタイル: ${service.summary}`,
      sourceMomentId: service.id,
      sourceExcerpt: service.summary,
      sortOrder: order++,
    });
  }

  return items;
}