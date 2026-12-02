import { prepareIsolatedVerifyDb } from "./verify-isolated-db";

prepareIsolatedVerifyDb("summary");

import { closeDb } from "../src/db/client";
import { buildGuestSummary } from "../src/lib/guests/summary";
import { getFacilityToday } from "../src/lib/brief/timezone";
import { importCanonicalRows } from "../src/lib/import/run-import";
import { validateCanonicalFields } from "../src/lib/import/validate";
import { resolveWithNewGuest } from "../src/lib/resolution/resolve";
import { getReservationByExternalId } from "../src/lib/repositories/reservations";
import { createTimelineEntry, listTimelineForGuest } from "../src/lib/repositories/timeline";

function addDays(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

function main() {
  const today = getFacilityToday();
  const ext = `BK-SUMMARY-${Date.now()}`;
  const raw = {
    external_reservation_id: ext,
    guest_name: "Summary テスト",
    check_in: today,
    check_out: addDays(today, 2),
    email: `summary-${Date.now()}@example.com`,
    phone: "",
    guest_name_kana: "",
    guest_count: "",
    room: "202",
    source: "",
    booked_at: "",
    notes: "verify summary",
  };
  const v = validateCanonicalFields(raw);
  if (!v.ok) throw new Error(v.message);
  importCanonicalRows([raw], "manual");
  const reservation = getReservationByExternalId(ext);
  if (!reservation) throw new Error("no reservation");

  const { guestId } = resolveWithNewGuest(reservation.id);
  const summary = buildGuestSummary(guestId, today);
  if (!summary) throw new Error("no summary");
  if (!summary.currentReservation) throw new Error("no current reservation");
  if (summary.currentStayRoom !== "202") throw new Error("room mismatch");

  createTimelineEntry({ guestId, body: "接客メモテスト" });
  const entries = listTimelineForGuest(guestId);
  if (entries.length < 1) throw new Error("timeline empty");
  const updated = buildGuestSummary(guestId, today);
  if (!updated || updated.timelineTotalCount < 1) throw new Error("timeline count");

  console.log("verify-summary: ok");
}

main();
closeDb();