import type { reservations } from "@/db/schema";
import { bestRepeatMatchCandidate, scoreRepeatMatchCandidates } from "@/lib/recognition/match-score";
import { ResolutionError } from "./errors";

type Reservation = typeof reservations.$inferSelect;

export class ResolveGuardError extends ResolutionError {
  constructor(message: string, code: "not_found" | "already_linked" | "invalid" | "risk_ack_required") {
    super(message, code === "risk_ack_required" ? "invalid" : code);
    this.guardCode = code;
  }
  readonly guardCode: "not_found" | "already_linked" | "invalid" | "risk_ack_required";
}

export function assertCanLinkExistingGuest(
  reservation: Reservation,
  guestId: string,
  confirmedRisk?: boolean,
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

  const ranked = scoreRepeatMatchCandidates(reservation).find((c) => c.guestId === guestId);
  const top = bestRepeatMatchCandidate(reservation);
  const target = ranked ?? (top?.guestId === guestId ? top : null);

  if (target?.requireDeliberateConfirm && !confirmedRisk) {
    throw new ResolveGuardError(
      "連絡先や名前の食い違いがあります。確認済みフラグ（confirmedRisk）が必要です。",
      "risk_ack_required",
    );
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
    if (err.guardCode === "risk_ack_required") return 422;
    return 400;
  }
  if (err instanceof ResolutionError) {
    if (err.code === "not_found") return 404;
    if (err.code === "already_linked") return 409;
    return 400;
  }
  return 500;
}