import { closeDb } from "../src/db/client";
import { generateGuestAiSummary } from "../src/lib/ai/guest-summary";
import { getFacilityToday } from "../src/lib/brief/timezone";
import { importCanonicalRows } from "../src/lib/import/run-import";
import { validateCanonicalFields } from "../src/lib/import/validate";
import { resolveWithNewGuest } from "../src/lib/resolution/resolve";
import { getReservationByExternalId } from "../src/lib/repositories/reservations";

function addDays(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

async function main() {
  process.env.AI_PROVIDER = "stub";
  delete process.env.OPENAI_API_KEY;

  const today = getFacilityToday();
  const ext = `BK-AI-${Date.now()}`;
  const raw = {
    external_reservation_id: ext,
    guest_name: "AI テスト",
    check_in: today,
    check_out: addDays(today, 1),
    email: `ai-${Date.now()}@example.com`,
    phone: "",
    guest_name_kana: "",
    guest_count: "",
    room: "",
    source: "",
    booked_at: "",
    notes: "",
  };
  const v = validateCanonicalFields(raw);
  if (!v.ok) throw new Error(v.message);
  importCanonicalRows([raw], "manual");
  const reservation = getReservationByExternalId(ext);
  if (!reservation) throw new Error("no reservation");
  const { guestId } = resolveWithNewGuest(reservation.id);

  const result = await generateGuestAiSummary(guestId);
  if (!result.text || result.text.length < 20) {
    throw new Error("summary too short");
  }
  if (result.source !== "stub" && result.source !== "fallback") {
    throw new Error(`unexpected source ${result.source}`);
  }
  const sentences = result.text.split(/[。\n]/).filter(Boolean);
  if (sentences.length < 3) throw new Error("expected 3+ sentences");

  console.log("verify-ai: ok");
}

main().then(() => closeDb());