import type { reservations } from "@/db/schema";
import { isUsableStaffDisplayName } from "@/lib/auth/staff-display-name";
import { getGuestById } from "@/lib/repositories/guests";
import { buildLinkReasons } from "./link-reasons";
import {
  issueLinkRiskToken,
  linkRequiresDeliberateConfirm,
  verifyAndConsumeLinkRiskToken,
} from "./risk-token";
import { ResolutionError } from "./errors";

type Reservation = typeof reservations.$inferSelect;

export class ResolveGuardError extends ResolutionError {
  constructor(
    message: string,
    code:
      | "not_found"
      | "already_linked"
      | "invalid"
      | "risk_ack_required"
      | "forbidden",
    readonly riskId?: string | null,
  ) {
    super(message, code === "risk_ack_required" ? "risk_token_required" : code);
    this.guardCode = code;
  }
  readonly guardCode:
    | "not_found"
    | "already_linked"
    | "invalid"
    | "risk_ack_required"
    | "forbidden";
}

export function assertCanLinkExistingGuest(
  reservation: Reservation,
  guestId: string,
  riskToken: string | undefined,
  sessionStaff: string,
  sessionSid: string,
) {
  if (!reservation) {
    throw new ResolveGuardError("予約が見つかりません", "not_found");
  }
  if (reservation.guestResolutionStatus === "linked") {
    throw new ResolveGuardError(
      "紐付け済みです。付け替えるには先に「紐付けを外す」が必要です。",
      "already_linked",
    );
  }
  if (
    reservation.guestResolutionStatus !== "unresolved" &&
    reservation.guestResolutionStatus !== "reconfirm"
  ) {
    throw new ResolveGuardError("この予約は紐付けできません", "invalid");
  }

  const guest = getGuestById(guestId);
  if (!guest) {
    throw new ResolveGuardError("お客様が見つかりません", "not_found");
  }

  if (!isUsableStaffDisplayName(sessionStaff)) {
    throw new ResolveGuardError(
      "ログイン時に表示名を入力してから紐付けしてください。",
      "invalid",
    );
  }

  void buildLinkReasons(reservation, guest);
  const gate = linkRequiresDeliberateConfirm(reservation, guestId);
  const issued = issueLinkRiskToken(
    reservation,
    guestId,
    sessionStaff,
    sessionSid,
  );
  if (!riskToken) {
    throw new ResolveGuardError(
      gate.line ?? issued.line ?? "確認用トークンが必要です。",
      "risk_ack_required",
      issued.riskId,
    );
  }
  try {
    verifyAndConsumeLinkRiskToken(
      reservation.id,
      guestId,
      riskToken,
      sessionSid,
    );
  } catch (e) {
    const msg =
      e instanceof Error && e.message === "expired"
        ? "確認トークンの有効期限が切れています。もう一度取得してください。"
        : e instanceof Error && e.message === "used"
          ? "確認トークンは既に使用済みです。もう一度取得してください。"
          : e instanceof Error && e.message === "session"
            ? "確認トークンは取得したログイン者のみ使えます。"
            : "確認トークンが無効です。";
    throw new ResolveGuardError(msg, "risk_ack_required", issued.riskId);
  }
}

export function assertCanMarkDifferent(reservation: Reservation) {
  if (reservation.guestResolutionStatus === "linked") {
    throw new ResolveGuardError(
      "紐付け済みの予約に「別の方」は使えません。先に紐付けを外してください。",
      "already_linked",
    );
  }
}

export function assertCanCreateNewGuest(reservation: Reservation) {
  if (reservation.guestResolutionStatus === "linked") {
    throw new ResolveGuardError("すでに紐付け済みです", "already_linked");
  }
}

export function httpStatusForGuard(err: unknown): number {
  if (err instanceof ResolveGuardError) {
    if (err.guardCode === "risk_ack_required") return 422;
    if (err.guardCode === "not_found") return 404;
    if (err.guardCode === "already_linked") return 409;
    if (err.guardCode === "forbidden") return 403;
    return 400;
  }
  if (err instanceof ResolutionError) {
    if (err.code === "not_found") return 404;
    if (err.code === "already_linked") return 409;
    if (err.code === "forbidden") return 403;
    return 400;
  }
  return 500;
}