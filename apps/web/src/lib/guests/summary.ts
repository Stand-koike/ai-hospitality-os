import type { reservations } from "@/db/schema";
import { getFacilityToday } from "@/lib/brief/timezone";
import { getGuestById } from "@/lib/repositories/guests";
import { listReservations } from "@/lib/repositories/reservations";
import { listStaysForGuest } from "@/lib/repositories/stays";
import { listTimelineForGuest } from "@/lib/repositories/timeline";

export type GuestSummary = {
  guestId: string;
  displayName: string;
  contactEmail: string | null;
  contactPhone: string | null;
  currentReservation: typeof reservations.$inferSelect | null;
  currentStayRoom: string | null;
  completedStayCount: number;
  plannedStayCount: number;
  lastCompletedCheckOut: string | null;
  recentTimeline: {
    id: string;
    body: string;
    occurredAt: string;
  }[];
  timelineTotalCount: number;
};

export function pickCurrentReservation(
  guestId: string,
  today: string,
): typeof reservations.$inferSelect | null {
  const linked = listReservations()
    .filter((r) => r.guestId === guestId)
    .sort((a, b) => a.checkInDate.localeCompare(b.checkInDate));

  if (linked.length === 0) return null;

  const inHouse = linked.find(
    (r) => r.checkInDate <= today && today < r.checkOutDate,
  );
  if (inHouse) return inHouse;

  const upcoming = linked.find((r) => r.checkInDate >= today);
  if (upcoming) return upcoming;

  return linked[linked.length - 1] ?? null;
}

/** そのお客様に紐付け済みの予約（日付順） */
export function listLinkedReservationsForGuest(
  guestId: string,
): (typeof reservations.$inferSelect)[] {
  return listReservations()
    .filter(
      (r) => r.guestId === guestId && r.guestResolutionStatus === "linked",
    )
    .sort(
      (a, b) =>
        a.checkInDate.localeCompare(b.checkInDate) ||
        a.checkOutDate.localeCompare(b.checkOutDate) ||
        a.id.localeCompare(b.id),
    );
}

/**
 * 記録画面で扱う予約。明示指定（?reservationId=）があればそれを最優先し、
 * 無ければ従来の「現在の予約」を使う。別の予約を勝手に対象にしないための入口。
 */
export function resolveRecordReservation(
  guestId: string,
  requestedReservationId: string | null | undefined,
  today = getFacilityToday(),
): typeof reservations.$inferSelect | null {
  if (requestedReservationId) {
    const requested = listLinkedReservationsForGuest(guestId).find(
      (r) => r.id === requestedReservationId,
    );
    if (requested) return requested;
  }
  return pickCurrentReservation(guestId, today);
}

export function buildGuestSummary(
  guestId: string,
  today = getFacilityToday(),
): GuestSummary | null {
  const guest = getGuestById(guestId);
  if (!guest) return null;

  const stays = listStaysForGuest(guestId);
  const completed = stays.filter((s) => s.status === "completed");
  const planned = stays.filter((s) => s.status === "planned");

  const lastCompletedCheckOut =
    completed.length > 0
      ? [...completed]
          .sort((a, b) => b.checkOutDate.localeCompare(a.checkOutDate))[0]
          ?.checkOutDate ?? null
      : null;

  const timelineAll = listTimelineForGuest(guestId).sort((a, b) =>
    a.occurredAt.localeCompare(b.occurredAt),
  );
  const recentTimeline = [...timelineAll]
    .reverse()
    .slice(0, 3)
    .map((e) => ({
      id: e.id,
      body: e.body,
      occurredAt: e.occurredAt,
    }));

  const currentReservation = pickCurrentReservation(guestId, today);

  return {
    guestId: guest.id,
    displayName: guest.preferredCallName?.trim() || guest.displayName,
    contactEmail: guest.contactEmail,
    contactPhone: guest.contactPhone,
    currentReservation,
    currentStayRoom: currentReservation?.roomLabel ?? null,
    completedStayCount: completed.length,
    plannedStayCount: planned.length,
    lastCompletedCheckOut,
    recentTimeline,
    timelineTotalCount: timelineAll.length,
  };
}