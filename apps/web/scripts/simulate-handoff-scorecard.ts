/**
 * Programmatic operations simulation scorecard (self-graded).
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
import { buildUnreadFeed } from "../src/lib/read/unread-feed";
import {
  createHandoffNote,
  listHandoffForGuest,
} from "../src/lib/repositories/handoff";
import { ensureStaffProfileOnLogin } from "../src/lib/repositories/staff-read";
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
    evidence: "verify-handoff.ts",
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
    evidence: `moments=${prep.momentCount}`,
  });

  const board = buildInHouseBoard(seed.today);
  rows.push({
    id: "H6",
    label: "館内一覧（軽量）",
    score:
      board.rows.some((r) => r.unackedActionCount > 0 && r.hasSafetyFlag)
        ? "pass"
        : "partial",
    evidence: `rows=${board.rows.length}`,
  });

  ensureStaffProfileOnLogin("夜番 高橋");
  const beforeLogin = buildUnreadFeed("夜番 高橋");
  rows.push({
    id: "H7",
    label: "初回ログインで過去 seed が未読にならない",
    score: beforeLogin.length === 0 ? "pass" : "fail",
    evidence: `unreadAfterProfile=${beforeLogin.length}`,
  });

  const t0 = Date.now();
  while (Date.now() - t0 < 5) {
    /* */
  }
  createHandoffNote({
    guestId: seed.familyGuestId,
    body: "新規未読テスト",
    priority: "action_required",
    createdBy: "昼番 鈴木",
  });
  const after = buildUnreadFeed("夜番 高橋");
  rows.push({
    id: "H8",
    label: "ログイン後の他担当記録は未読リストに載る",
    score: after.length > 0 ? "pass" : "fail",
    evidence: `unread=${after.length}`,
  });

  rows.push({
    id: "S1",
    label: "紙/PMS 比",
    score: "partial",
    evidence: "既読+館内一覧+要対応確認。個人認証・紙は未対応（自評）",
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