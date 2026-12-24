import { getFacilityToday } from "@/lib/brief/timezone";
import { listReservations } from "@/lib/repositories/reservations";
import { getStayByReservationId, listStaysForGuest } from "@/lib/repositories/stays";
import { formatFacilityDate } from "@/lib/time/format-facility";
import {
  listMergedTimelineForGuest,
  type MergedTimelineEntry,
} from "@/lib/timeline/merged";
import { pickCurrentReservation } from "./summary";

export type StayHistoryRow = {
  reservationId: string;
  stayId: string | null;
  checkInDate: string;
  checkOutDate: string;
  status: string | null;
  purpose: string | null;
  roomLabel: string | null;
  isCurrent: boolean;
  recordCount: number;
};

function dateInStayWindow(
  iso: string,
  checkIn: string,
  checkOut: string,
): boolean {
  const day = formatFacilityDate(iso);
  return day >= checkIn && day < checkOut;
}

export function recordsForStay(
  guestId: string,
  reservationId: string,
  checkInDate: string,
  checkOutDate: string,
): MergedTimelineEntry[] {
  return listMergedTimelineForGuest(guestId)
    .filter((entry) => {
      if (entry.relatedReservationId === reservationId) return true;
      if (entry.relatedReservationId) return false;
      return dateInStayWindow(entry.occurredAt, checkInDate, checkOutDate);
    })
    .sort((a, b) => b.occurredAt.localeCompare(a.occurredAt));
}

/** どの滞在の記録にも入らないメモ・記録の件数（予約なし・滞在期間外など） */
export function countUnassignedRecords(guestId: string): number {
  const linked = listReservations().filter(
    (r) => r.guestId === guestId && r.guestResolutionStatus === "linked",
  );
  const linkedIds = new Set(linked.map((r) => r.id));
  return listMergedTimelineForGuest(guestId).filter((entry) => {
    if (entry.relatedReservationId) {
      return !linkedIds.has(entry.relatedReservationId);
    }
    return !linked.some((r) =>
      dateInStayWindow(entry.occurredAt, r.checkInDate, r.checkOutDate),
    );
  }).length;
}

export function buildStayHistory(
  guestId: string,
  today = getFacilityToday(),
): StayHistoryRow[] {
  const current = pickCurrentReservation(guestId, today);
  const linked = listReservations().filter(
    (r) => r.guestId === guestId && r.guestResolutionStatus === "linked",
  );
  const stays = listStaysForGuest(guestId);
  const byReservation = new Map(stays.map((s) => [s.reservationId, s]));
  const timeline = listMergedTimelineForGuest(guestId);

  return linked
    .map((r) => {
      const stay = byReservation.get(r.id) ?? getStayByReservationId(r.id);
      const recordCount = timeline.filter((entry) => {
        if (entry.relatedReservationId === r.id) return true;
        if (entry.relatedReservationId) return false;
        return dateInStayWindow(entry.occurredAt, r.checkInDate, r.checkOutDate);
      }).length;
      return {
        reservationId: r.id,
        stayId: stay?.id ?? null,
        checkInDate: r.checkInDate,
        checkOutDate: r.checkOutDate,
        status: stay?.status ?? null,
        purpose: stay?.purpose ?? null,
        roomLabel: r.roomLabel,
        isCurrent: current?.id === r.id,
        recordCount,
      };
    })
    .sort((a, b) => b.checkInDate.localeCompare(a.checkInDate));
}
