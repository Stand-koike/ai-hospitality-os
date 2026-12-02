import { prepareIsolatedVerifyDb } from "./verify-isolated-db";

prepareIsolatedVerifyDb("gamma3");

import { closeDb } from "../src/db/client";
import { generateCitedSuggestions } from "../src/lib/ai/cited-suggestions";
import { getSeasonalContext } from "../src/lib/profiling/seasonal-rules";
import { getFacilityToday } from "../src/lib/brief/timezone";
import { importCanonicalRows } from "../src/lib/import/run-import";
import { validateCanonicalFields } from "../src/lib/import/validate";
import { resolveWithNewGuest } from "../src/lib/resolution/resolve";
import { getReservationByExternalId } from "../src/lib/repositories/reservations";
import { createGuestMoment } from "../src/lib/repositories/moments";

function assert(cond: boolean, msg: string) {
  if (!cond) throw new Error(msg);
}

function addDays(iso: string, days: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

function main() {
  process.env.AI_PROVIDER = "stub";
  const today = getFacilityToday();
  const ctx = getSeasonalContext(today);
  assert(ctx.rules.length >= 1, "rules");

  const ext = `BK-G3-${Date.now()}`;
  const raw = {
    external_reservation_id: ext,
    guest_name: "季節 太郎",
    check_in: today,
    check_out: addDays(today, 2),
    email: `g3-${Date.now()}@example.com`,
    phone: "",
    guest_name_kana: "",
    guest_count: "",
    room: "",
    source: "",
    booked_at: "",
    notes: "",
  };
  assert(validateCanonicalFields(raw).ok, "v");
  importCanonicalRows([raw], "manual");
  const res = getReservationByExternalId(ext)!;
  const { guestId } = resolveWithNewGuest(res.id);
  for (const cat of ["food_drink", "room_bedding", "companions"] as const) {
    createGuestMoment({ guestId, categoryId: cat, summary: `g3 ${cat}` });
  }

  generateCitedSuggestions(guestId).then((r) => {
    assert(r.eligible, "eligible");
    const seasonSug = r.suggestions.find((s) =>
      s.citations.some((c) => c.sourceKind === "seasonal_rule"),
    );
    assert(!!seasonSug, "seasonal citation");
    console.log("verify-gamma3: ok");
    closeDb();
  });
}

main();