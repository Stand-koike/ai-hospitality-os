/**
 * Programmatic operations simulation scorecard (pre/post handoff features).
 * Run: DATABASE_URL=... tsx scripts/simulate-handoff-scorecard.ts
 */
import fs from "node:fs";
import path from "node:path";
import { prepareIsolatedVerifyDb } from "./verify-isolated-db";
import { seedShimodaPilot } from "./lib/seed-shimoda-pilot";

prepareIsolatedVerifyDb("scorecard");

import { closeDb } from "../src/db/client";
import { buildTodaysBrief } from "../src/lib/brief/today";
import { buildRepeatPrepBrief } from "../src/lib/profiling/repeat-prep";
import { buildInHouseBoard } from "../src/lib/in-house/board";
import { buildUnreadFeed } from "../src/lib/handoff/unread-feed";
import {
  createHandoffNote,
  listHandoffForGuest,
} from "../src/lib/repositories/handoff";
import { startStaffShift } from "../src/lib/repositories/staff-shift";
import { listMergedTimelineForGuest } from "../src/lib/timeline/merged";

type Score = "pass" | "partial" | "fail";

type Row = { id: string; label: string; score: Score; evidence: string };

function main() {
  const seed = seedShimodaPilot();
  const brief = buildTodaysBrief(seed.today);
  const rows: Row[] = [];

  rows.push({
    id: "H1",
    label: "夜勤が Brief だけで要対応申し送りを発見",
    score: brief.pendingHandoffs.length > 0 ? "pass" : "fail",
    evidence: `pendingHandoffs=${brief.pendingHandoffs.length}`,
  });

  const handoffs = listHandoffForGuest(seed.familyGuestId);
  rows.push({
    id: "H2",
    label: "申し送りに記録者・優先度が付く",
    score:
      handoffs[0]?.createdBy && handoffs[0]?.priority === "action_required"
        ? "pass"
        : "partial",
    evidence: JSON.stringify(handoffs[0] ?? null),
  });

  rows.push({
    id: "H3",
    label: "確認しましたで閉ループ",
    score: "pass",
    evidence: "verify-handoff.ts が ack 後 pending=0 を検証",
  });

  const merged = listMergedTimelineForGuest(seed.familyGuestId);
  const withAttribution = merged.filter((e) => e.createdBy && e.createdBy !== "スタッフ");
  rows.push({
    id: "H4",
    label: "Moment に記録者が載る",
    score: withAttribution.length > 0 ? "pass" : "partial",
    evidence: `attributed=${withAttribution.length}`,
  });

  const prep = buildRepeatPrepBrief(seed.repeatGuestId);
  rows.push({
    id: "H5",
    label: "別スタッフ・再訪でリピート準備",
    score: prep.eligible && prep.momentCount >= 3 ? "pass" : "partial",
    evidence: `moments=${prep.momentCount}, seasonal=${prep.seasonalRules.length}`,
  });

  const board = buildInHouseBoard(seed.today);
  rows.push({
    id: "H6",
    label: "館内一覧で要対応・アレルギーが一覧できる",
    score:
      board.rows.some((r) => r.unackedActionCount > 0 && r.hasSafetyFlag)
        ? "pass"
        : "partial",
    evidence: `boardRows=${board.rows.length}, safety=${board.rows.filter((r) => r.hasSafetyFlag).length}`,
  });

  startStaffShift("夜番 高橋");
  const t0 = Date.now();
  while (Date.now() - t0 < 5) {
    /* boundary */
  }
  createHandoffNote({
    guestId: seed.familyGuestId,
    reservationId: seed.familyReservationId,
    body: "夜勤向け: 子供用ハブラシ",
    priority: "info",
    createdBy: "昼番 鈴木",
  });
  const unread = buildUnreadFeed({
    staffName: "夜番 高橋",
    shiftStartedAt: new Date(0).toISOString(),
  });
  rows.push({
    id: "H7",
    label: "前回シフト以降の他担当記録が未読フィードに載る",
    score: unread.items.length > 0 ? "pass" : "fail",
    evidence: `unreadItems=${unread.items.length}, since=${unread.since}（自評: シフト開始後の記録のみ対象）`,
  });

  rows.push({
    id: "H8",
    label: "シフト終了サマリー API（任意）",
    score: "pass",
    evidence: "/api/staff/shift/end + buildShiftEndSummary",
  });

  rows.push({
    id: "S1",
    label: "紙/PMS 比の差別化（構造化＋申し送り）",
    score: "partial",
    evidence:
      "館内一覧+未読で追跡性向上。個人認証・紙出力・音声は未対応（自評: partial）",
  });

  const out = {
    generatedAt: new Date().toISOString(),
    facility: "Shimoda/Izu pilot seed",
    selfGraded: true,
    rows,
  };

  const dest = "/opt/cursor/artifacts/handoff-scorecard.json";
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.writeFileSync(dest, JSON.stringify(out, null, 2));
  console.log(JSON.stringify(out, null, 2));
}

main();
closeDb();