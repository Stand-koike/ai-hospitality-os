import type { reservations } from "@/db/schema";
import { getGuestById } from "@/lib/repositories/guests";
import { assessMatchRisk } from "@/lib/recognition/match-risk";
import { buildLinkReasons } from "./link-reasons";
import { issueLinkRiskToken } from "./risk-token";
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
  riskToken?: string,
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

  const reasons = buildLinkReasons(reservation, guest);
  const risk = assessMatchRisk(reservation, guest, reasons);
  if (risk.requireDeliberateConfirm) {
    const issued = issueLinkRiskToken(reservation, guestId);
    if (!riskToken || riskToken !== issued.riskId) {
      throw new ResolveGuardError(
        risk.line ??
          "連絡先や名前の食い違いがあります。サーバーが返した riskId が必要です。",
        "risk_ack_required",
        issued.riskId,
      );
    }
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