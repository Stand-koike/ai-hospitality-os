import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import type { reservations } from "@/db/schema";
import { getSqlite } from "@/db/client";
import { isUsableStaffDisplayName } from "@/lib/auth/staff-display-name";
import { getAuthSecret } from "@/lib/auth/config";
import { assessMatchRisk, type MatchRiskKind } from "@/lib/recognition/match-risk";
import { scoreRepeatMatchCandidates } from "@/lib/recognition/match-score";
import { getGuestById } from "@/lib/repositories/guests";
import { buildLinkReasons } from "./link-reasons";

type Reservation = typeof reservations.$inferSelect;

const TOKEN_TTL_MS = 5 * 60 * 1000;
const MIN_SCORE_IN_LIST = 50;

type TokenPayload = {
  rid: string;
  gid: string;
  sid: string;
  kind: MatchRiskKind | "link_confirm";
  exp: number;
  jti: string;
};

function signPayload(payload: TokenPayload): string {
  const body = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = createHmac("sha256", getAuthSecret())
    .update(body)
    .digest("base64url");
  return `${body}.${sig}`;
}

function parseToken(token: string): TokenPayload | null {
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [body, sig] = parts;
  const expected = createHmac("sha256", getAuthSecret())
    .update(body)
    .digest("base64url");
  try {
    if (
      expected.length !== sig.length ||
      !timingSafeEqual(Buffer.from(expected), Buffer.from(sig))
    ) {
      return null;
    }
  } catch {
    return null;
  }
  try {
    const parsed = JSON.parse(
      Buffer.from(body, "base64url").toString("utf8"),
    ) as TokenPayload & { staff?: string };
    if (!parsed.sid && parsed.staff) return null;
    return parsed;
  } catch {
    return null;
  }
}

function markTokenUsed(jti: string) {
  try {
    getSqlite()
      .prepare(
        "INSERT INTO link_risk_token_use (jti, used_at) VALUES (?, ?)",
      )
      .run(jti, new Date().toISOString());
  } catch {
    throw new Error("used");
  }
}

function isTokenUsed(jti: string): boolean {
  const row = getSqlite()
    .prepare("SELECT jti FROM link_risk_token_use WHERE jti = ?")
    .get(jti) as { jti: string } | undefined;
  return Boolean(row);
}

export function linkRequiresDeliberateConfirm(
  reservation: Reservation,
  guestId: string,
): { required: boolean; line: string | null; kind: MatchRiskKind | "link_confirm" } {
  const guest = getGuestById(guestId);
  if (!guest) {
    return { required: true, line: "お客様が見つかりません。", kind: "link_confirm" };
  }
  const reasons = buildLinkReasons(reservation, guest);
  const risk = assessMatchRisk(reservation, guest, reasons);
  const candidates = scoreRepeatMatchCandidates(reservation, 10);
  const row = candidates.find((c) => c.guestId === guestId);
  const outsideList = !row;
  const weakOverlap = !row || row.score < MIN_SCORE_IN_LIST;

  const line =
    risk.line ??
    (outsideList
      ? "候補一覧外のお客様です。慎重に確認してください。"
      : weakOverlap
        ? "一致根拠が弱いです。同一人物であることを確認してください。"
        : "既存のお客様への紐付けです。同一人物であることを確認してください。");
  const kind =
    outsideList || weakOverlap ? "link_confirm" : risk.kind ?? "link_confirm";
  return { required: true, line, kind };
}

export function issueLinkRiskToken(
  reservation: Reservation,
  guestId: string,
  sessionStaff: string,
  sessionSid: string,
): { required: boolean; riskId: string | null; line: string | null } {
  const gate = linkRequiresDeliberateConfirm(reservation, guestId);
  if (!isUsableStaffDisplayName(sessionStaff)) {
    return {
      required: true,
      riskId: null,
      line: "ログイン時に表示名を入力してください。",
    };
  }
  const sid = sessionSid.trim();
  if (!sid) {
    return {
      required: true,
      riskId: null,
      line: "セッションが無効です。再ログインしてください。",
    };
  }
  const payload: TokenPayload = {
    rid: reservation.id,
    gid: guestId,
    sid,
    kind: gate.kind,
    exp: Date.now() + TOKEN_TTL_MS,
    jti: randomBytes(12).toString("hex"),
  };
  return {
    required: true,
    riskId: signPayload(payload),
    line: gate.line,
  };
}

export function verifyAndConsumeLinkRiskToken(
  reservationId: string,
  guestId: string,
  token: string | undefined,
  sessionSid: string,
): void {
  if (!token?.trim()) throw new Error("missing");
  const payload = parseToken(token);
  if (!payload) throw new Error("invalid");
  if (payload.rid !== reservationId || payload.gid !== guestId) {
    throw new Error("invalid");
  }
  if (payload.exp < Date.now()) throw new Error("expired");
  const sid = sessionSid.trim();
  if (!sid || sid !== payload.sid) throw new Error("session");
  if (isTokenUsed(payload.jti)) throw new Error("used");
  markTokenUsed(payload.jti);
}