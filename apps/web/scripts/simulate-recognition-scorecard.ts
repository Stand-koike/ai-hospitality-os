import fs from "node:fs";
import path from "node:path";
import { prepareIsolatedVerifyDb } from "./verify-isolated-db";
import { scoreCase, seedRecognitionPilot } from "./lib/seed-recognition-pilot";

prepareIsolatedVerifyDb("recognition-scorecard");

import { closeDb } from "../src/db/client";
import { getRepeatMatchForReservation } from "../src/lib/repositories/repeat-match";

type Score = "pass" | "partial" | "fail";

function main() {
  const seed = seedRecognitionPilot();
  const rows: { id: string; label: string; score: Score; evidence: string }[] = [];

  const married = scoreCase(seed.marriedRenameReservationId)[0];
  rows.push({
    id: "R1",
    label: "旧姓変更（メールで候補）",
    score: married?.reasons.includes("email_match") ? "pass" : "partial",
    evidence: married ? married.reasons.join(",") : "none",
  });

  const kana = scoreCase(seed.kanaOtaReservationId)[0];
  rows.push({
    id: "R2",
    label: "カナのみOTA",
    score: kana?.guestId === seed.repeatGuestId ? "pass" : "fail",
    evidence: `top=${kana?.displayName}`,
  });

  const phone = scoreCase(seed.phoneChangedReservationId)[0];
  rows.push({
    id: "R3",
    label: "電話変更（メール一致）",
    score: phone?.reasons.includes("email_match") ? "pass" : "partial",
    evidence: phone?.reasons.join(",") ?? "",
  });

  const same = scoreCase(seed.sameNameFalseReservationId);
  rows.push({
    id: "R4",
    label: "同名別人（候補は出るが自動紐付けなし）",
    score:
      same.length >= 1 && getRepeatMatchForReservation(seed.sameNameFalseReservationId)?.status === "pending"
        ? "partial"
        : "fail",
    evidence: `candidates=${same.length}（人が選ぶ必要あり・自評）`,
  });

  const proxy = scoreCase(seed.proxyReservationId);
  rows.push({
    id: "R5",
    label: "代理予約（弱い一致）",
    score: proxy.length === 0 ? "pass" : "partial",
    evidence: `candidates=${proxy.length}（未実装: party 過去なし）`,
  });

  const out = {
    generatedAt: new Date().toISOString(),
    selfGraded: true,
    rows,
  };
  let dest = path.join(process.cwd(), "recognition-scorecard.json");
  const artifact = "/opt/cursor/artifacts/recognition-scorecard.json";
  try {
    fs.mkdirSync(path.dirname(artifact), { recursive: true });
    dest = artifact;
  } catch {
    /* use cwd fallback */
  }
  fs.writeFileSync(dest, JSON.stringify(out, null, 2));
  console.log(JSON.stringify(out, null, 2));
}

main();
closeDb();