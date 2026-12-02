/**
 * Handoff phase 2: in-house board, unread feed, shift state.
 */
import { prepareIsolatedVerifyDb } from "./verify-isolated-db";
import { seedShimodaPilot } from "./lib/seed-shimoda-pilot";

prepareIsolatedVerifyDb("handoff2");

import { closeDb } from "../src/db/client";
import { buildInHouseBoard } from "../src/lib/in-house/board";
import { buildUnreadFeed } from "../src/lib/handoff/unread-feed";
import { createHandoffNote } from "../src/lib/repositories/handoff";
import {
  ensureStaffShiftOnLogin,
  markStaffFeedRead,
  resolveShiftStart,
  startStaffShift,
} from "../src/lib/repositories/staff-shift";
import { nowIso } from "../src/lib/time";

function assert(cond: boolean, msg: string) {
  if (!cond) throw new Error(msg);
}

function main() {
  const seed = seedShimodaPilot();
  const board = buildInHouseBoard(seed.today);
  assert(board.rows.length >= 2, "in-house board rows");
  const family = board.rows.find((r) => r.guestId === seed.familyGuestId);
  assert(!!family, "family on board");
  assert(family!.unackedActionCount >= 1, "family unacked on board");
  assert(family!.hasSafetyFlag, "family safety flag");

  ensureStaffShiftOnLogin("昼番 鈴木", nowIso());
  startStaffShift("夜番 高橋");
  const t0 = Date.now();
  while (Date.now() - t0 < 5) {
    /* ensure recordedAt > shift boundary */
  }
  createHandoffNote({
    guestId: seed.familyGuestId,
    reservationId: seed.familyReservationId,
    body: "夜勤テスト: 枕の追加",
    priority: "info",
    createdBy: "昼番 鈴木",
  });
  createHandoffNote({
    guestId: seed.familyGuestId,
    reservationId: seed.familyReservationId,
    body: "要対応: 朝食ビュッフェ再確認",
    priority: "action_required",
    createdBy: "昼番 鈴木",
  });

  const feed = buildUnreadFeed({
    staffName: "夜番 高橋",
    shiftStartedAt: new Date(0).toISOString(),
  });
  assert(
    feed.items.some(
      (i) => i.kind === "handoff" && i.createdBy === "昼番 鈴木",
    ),
    "unread includes other staff handoff",
  );
  const firstHandoff = feed.items.find((i) => i.kind === "handoff");
  assert(
    firstHandoff?.priority === "action_required",
    "action_required sorts first",
  );

  const countBefore = feed.items.length;
  markStaffFeedRead("夜番 高橋");
  createHandoffNote({
    guestId: seed.walkInGuestId,
    body: "既読後の追記",
    priority: "info",
    createdBy: "昼番 鈴木",
  });
  const afterRead = buildUnreadFeed({
    staffName: "夜番 高橋",
    shiftStartedAt: resolveShiftStart("夜番 高橋", new Date(0).toISOString()),
  });
  assert(afterRead.items.length <= 2, "read clears older bucket");
  assert(countBefore >= 1, "had unread before read");

  console.log("verify-handoff2: ok");
}

main();
closeDb();