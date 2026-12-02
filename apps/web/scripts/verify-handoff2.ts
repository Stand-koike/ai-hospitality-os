/**
 * Read management: per-staff 既読, first-login cutoff, in-house board.
 */
import { prepareIsolatedVerifyDb } from "./verify-isolated-db";
import { seedShimodaPilot } from "./lib/seed-shimoda-pilot";

prepareIsolatedVerifyDb("handoff2");

import { closeDb } from "../src/db/client";
import { buildInHouseBoard } from "../src/lib/in-house/board";
import {
  buildUnreadFeed,
  markAllUnreadRead,
} from "../src/lib/read/unread-feed";
import { createHandoffNote } from "../src/lib/repositories/handoff";
import {
  ensureStaffProfileOnLogin,
  markItemRead,
} from "../src/lib/repositories/staff-read";

function assert(cond: boolean, msg: string) {
  if (!cond) throw new Error(msg);
}

function main() {
  const seed = seedShimodaPilot();
  const board = buildInHouseBoard(seed.today);
  assert(board.rows.length >= 2, "in-house board");
  const family = board.rows.find((r) => r.guestId === seed.familyGuestId);
  assert((family?.unackedActionCount ?? 0) >= 1, "family action pending");

  ensureStaffProfileOnLogin("夜番 高橋");
  const seedUnread = buildUnreadFeed("夜番 高橋");
  assert(seedUnread.length === 0, "seed before first login is not unread");

  const t0 = Date.now();
  while (Date.now() - t0 < 5) {
    /* boundary */
  }
  const newNote = createHandoffNote({
    guestId: seed.familyGuestId,
    reservationId: seed.familyReservationId,
    body: "夜勤向けメモ",
    priority: "info",
    createdBy: "昼番 鈴木",
  });
  const unread = buildUnreadFeed("夜番 高橋");
  assert(unread.some((u) => u.kind === "handoff" && u.id === newNote.id), "new note unread");

  markItemRead("夜番 高橋", "handoff", newNote.id);
  assert(
    !buildUnreadFeed("夜番 高橋").some((u) => u.id === newNote.id),
    "single read",
  );

  createHandoffNote({
    guestId: seed.familyGuestId,
    body: "2件目",
    priority: "action_required",
    createdBy: "昼番 鈴木",
  });
  assert(buildUnreadFeed("夜番 高橋").length >= 1, "second unread");
  markAllUnreadRead("夜番 高橋");
  assert(buildUnreadFeed("夜番 高橋").length === 0, "mark all");

  console.log("verify-handoff2: ok");
}

main();
closeDb();