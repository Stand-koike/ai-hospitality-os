/**
 * Handoff: pending alerts, ack flow, staff attribution on moments.
 */
import { prepareIsolatedVerifyDb } from "./verify-isolated-db";
import { seedShimodaPilot } from "./lib/seed-shimoda-pilot";

prepareIsolatedVerifyDb("handoff");

import { closeDb } from "../src/db/client";
import { buildTodaysBrief } from "../src/lib/brief/today";
import { buildRepeatPrepBrief } from "../src/lib/profiling/repeat-prep";
import {
  acknowledgeHandoffNote,
  listHandoffForGuest,
  listPendingActionRequired,
} from "../src/lib/repositories/handoff";
import { listMomentsForGuest } from "../src/lib/repositories/moments";

function assert(cond: boolean, msg: string) {
  if (!cond) throw new Error(msg);
}

function main() {
  const seed = seedShimodaPilot();
  const brief = buildTodaysBrief(seed.today);
  assert(brief.pendingHandoffs.length >= 1, "brief pending handoffs");
  assert(brief.inHouseCount >= 1, "in-house count");
  assert(
    brief.pendingHandoffs.some((h) => h.guestId === seed.familyGuestId),
    "family handoff on brief",
  );

  const notes = listHandoffForGuest(seed.familyGuestId);
  const pending = notes.find(
    (n) => n.priority === "action_required" && !n.acknowledgedAt,
  );
  assert(!!pending, "family pending note");
  acknowledgeHandoffNote(pending!.id, "夜番 高橋");
  assert(listPendingActionRequired().length === 0, "all acked");

  const prep = buildRepeatPrepBrief(seed.repeatGuestId);
  assert(prep.eligible, "repeat prep");
  assert(prep.momentCount >= 3, "repeat moments");
  assert(
    prep.priorityMoments.length + prep.otherMoments.length >= 1,
    "repeat prep moments",
  );

  const moments = listMomentsForGuest(seed.familyGuestId);
  assert(
    moments.some((m) => m.createdBy && m.createdBy !== "スタッフ"),
    "moment staff attribution",
  );

  console.log("verify-handoff: ok");
}

main();
closeDb();