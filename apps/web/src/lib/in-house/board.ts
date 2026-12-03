import { guestCallName } from "@/lib/guests/display-name";
import { buildConsolidatedSafetyLines } from "@/lib/guests/safety-display";
import { hasSafetyKeyword } from "@/lib/brief/safety-notes";
import { getFacilityToday } from "@/lib/brief/timezone";
import { listInHouseReservations } from "@/lib/brief/in-house";
import { getGuestById } from "@/lib/repositories/guests";
import { listHandoffForGuestIds } from "@/lib/repositories/handoff";
import { listReservations } from "@/lib/repositories/reservations";
import type { InHouseBoard, InHouseGuestRow, InHouseSection } from "./types";

export type { InHouseBoard, InHouseGuestRow, InHouseSection } from "./types";

function safetyFromGuest(guestId: string, notes: string | null): {
  flag: boolean;
  hint: string | null;
  lines: string[];
} {
  const lines = buildConsolidatedSafetyLines(guestId);
  if (lines.length > 0) {
    return { flag: true, hint: lines[0], lines };
  }
  if (hasSafetyKeyword(notes)) {
    return { flag: true, hint: "予約メモに注意キーワード", lines: [] };
  }
  return { flag: false, hint: null, lines: [] };
}

export function buildInHouseBoard(today = getFacilityToday()): InHouseBoard {
  const all = listReservations().filter(
    (r) => r.guestResolutionStatus === "linked" && r.guestId,
  );
  const inHouseIds = new Set(
    listInHouseReservations(today).map((r) => r.id),
  );

  const entries: {
    section: InHouseSection;
    reservationId: string;
    guestId: string;
    displayName: string;
    roomLabel: string | null;
    checkInDate: string;
    checkOutDate: string;
    notes: string | null;
  }[] = [];

  for (const r of all) {
    const guestId = r.guestId!;
    const displayName =
      r.guestId && r.guestResolutionStatus === "linked"
        ? guestCallName(guestId, r)
        : getGuestById(guestId)?.displayName ?? r.bookerName;
    if (inHouseIds.has(r.id)) {
      entries.push({
        section: "in_house",
        reservationId: r.id,
        guestId,
        displayName,
        roomLabel: r.roomLabel,
        checkInDate: r.checkInDate,
        checkOutDate: r.checkOutDate,
        notes: r.notes,
      });
    } else if (r.checkInDate === today) {
      entries.push({
        section: "arriving_today",
        reservationId: r.id,
        guestId,
        displayName,
        roomLabel: r.roomLabel,
        checkInDate: r.checkInDate,
        checkOutDate: r.checkOutDate,
        notes: r.notes,
      });
    } else if (r.checkOutDate === today) {
      entries.push({
        section: "departing_today",
        reservationId: r.id,
        guestId,
        displayName,
        roomLabel: r.roomLabel,
        checkInDate: r.checkInDate,
        checkOutDate: r.checkOutDate,
        notes: r.notes,
      });
    }
  }

  const guestIds = [...new Set(entries.map((e) => e.guestId))];
  const handoffMap = listHandoffForGuestIds(guestIds);

  const rows: InHouseGuestRow[] = entries.map((e) => {
    const handoffs = (handoffMap.get(e.guestId) ?? []).map((n) => ({
      id: n.id,
      body: n.body,
      priority: n.priority,
      createdBy: n.createdBy,
      recordedAt: n.recordedAt,
      acknowledgedAt: n.acknowledgedAt,
    }));
    const unackedActionCount = handoffs.filter(
      (n) => n.priority === "action_required" && !n.acknowledgedAt,
    ).length;
    const openInfoCount = handoffs.filter(
      (n) => n.priority === "info" && !n.acknowledgedAt,
    ).length;
    const safety = safetyFromGuest(e.guestId, e.notes);
    return {
      section: e.section,
      guestId: e.guestId,
      reservationId: e.reservationId,
      displayName: e.displayName,
      roomLabel: e.roomLabel,
      checkInDate: e.checkInDate,
      checkOutDate: e.checkOutDate,
      hasSafetyFlag: safety.flag,
      safetyHint: safety.hint,
      safetyLines: safety.lines,
      unackedActionCount,
      openInfoCount,
      handoffs,
    };
  });

  const order: Record<InHouseSection, number> = {
    in_house: 0,
    arriving_today: 1,
    departing_today: 2,
  };

  rows.sort((a, b) => {
    const s = order[a.section] - order[b.section];
    if (s !== 0) return s;
    return a.displayName.localeCompare(b.displayName, "ja");
  });

  return { date: today, rows };
}