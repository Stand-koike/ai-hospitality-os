import { eq } from "drizzle-orm";
import { getDb } from "@/db/client";
import { reservations } from "@/db/schema";
import { appendRepeatMatchDecisionLog } from "@/lib/repositories/decision-log";
import { createGuest, getGuestById, updateGuest } from "@/lib/repositories/guests";
import { syncPrepChecklistRows } from "@/lib/repositories/prep-checklist";
import { recordRepeatMatchDecision } from "@/lib/repositories/repeat-match";
import { getReservationById } from "@/lib/repositories/reservations";
import { createStay, getStayByReservationId } from "@/lib/repositories/stays";
import {
  buildIdentitySnapshot,
  serializeIdentitySnapshot,
} from "./identity-snapshot";

export class ResolutionError extends Error {
  constructor(
    message: string,
    readonly code: "not_found" | "already_linked" | "invalid",
  ) {
    super(message);
  }
}

function ensureStayForReservation(
  reservationId: string,
  guestId: string,
  checkIn: string,
  checkOut: string,
) {
  const existing = getStayByReservationId(reservationId);
  if (existing) return existing;
  return createStay({
    guestId,
    reservationId,
    checkInDate: checkIn,
    checkOutDate: checkOut,
    status: "planned",
  });
}

function parseAliases(raw: string | null): string[] {
  if (!raw) return [];
  try {
    const v = JSON.parse(raw) as unknown;
    return Array.isArray(v) ? v.filter((x) => typeof x === "string") : [];
  } catch {
    return [];
  }
}

function applyGuestCallNameOnLink(
  guestId: string,
  bookerName: string,
  guestDisplayName: string,
) {
  const guest = getGuestById(guestId);
  if (!guest) return;
  const aliases = parseAliases(guest.nameAliases);
  if (bookerName.trim() !== guestDisplayName.trim()) {
    if (!aliases.includes(guestDisplayName.trim())) {
      aliases.push(guestDisplayName.trim());
    }
    updateGuest(guestId, {
      preferredCallName: bookerName.trim(),
      nameAliases: JSON.stringify(aliases),
    });
  } else {
    updateGuest(guestId, { preferredCallName: bookerName.trim() });
  }
}

function persistKanaFromReservation(
  guestId: string,
  kana: string | null,
): { backfilled: boolean; value: string | null } {
  if (!kana?.trim()) return { backfilled: false, value: null };
  const guest = getGuestById(guestId);
  if (guest && !guest.nameKana?.trim()) {
    updateGuest(guestId, { nameKana: kana.trim() });
    return { backfilled: true, value: kana.trim() };
  }
  return { backfilled: false, value: guest?.nameKana ?? null };
}

function markReservationLinked(reservationId: string, guestId: string) {
  const reservation = getReservationById(reservationId);
  if (!reservation) return;
  const snapshot = serializeIdentitySnapshot(
    buildIdentitySnapshot({
      bookerName: reservation.bookerName,
      guestNameKana: reservation.guestNameKana,
      contactEmail: reservation.contactEmail,
      contactPhone: reservation.contactPhone,
    }),
  );
  const db = getDb();
  db.update(reservations)
    .set({
      guestId,
      guestResolutionStatus: "linked",
      identitySnapshotAtLink: snapshot,
    })
    .where(eq(reservations.id, reservationId))
    .run();
}

export function resolveToExistingGuest(
  reservationId: string,
  guestId: string,
  options?: { decidedBy?: string; recognition?: "confirmed_same" | "confirmed_different" },
) {
  const reservation = getReservationById(reservationId);
  if (!reservation) {
    throw new ResolutionError("予約が見つかりません", "not_found");
  }
  if (
    reservation.guestResolutionStatus === "linked" &&
    !options?.recognition
  ) {
    throw new ResolutionError("すでに紐付け済みです", "already_linked");
  }
  if (
    reservation.guestResolutionStatus === "reconfirm" &&
    reservation.guestId &&
    reservation.guestId !== guestId
  ) {
    throw new ResolutionError("再確認が必要です。いったん紐付けを解除してください。", "invalid");
  }
  const guest = getGuestById(guestId);
  if (!guest) {
    throw new ResolutionError("Guest が見つかりません", "not_found");
  }

  markReservationLinked(reservationId, guestId);
  const kana = persistKanaFromReservation(guestId, reservation.guestNameKana);
  applyGuestCallNameOnLink(guestId, reservation.bookerName, guest.displayName);

  if (options?.decidedBy && options.recognition) {
    recordRepeatMatchDecision({
      reservationId,
      status: options.recognition,
      decidedBy: options.decidedBy,
      candidateGuestId: guestId,
    });
    appendRepeatMatchDecisionLog({
      reservationId,
      candidateGuestId: guestId,
      action: options.recognition,
      decidedBy: options.decidedBy,
      detail: { kanaBackfill: kana },
    });
  }

  const stay = ensureStayForReservation(
    reservationId,
    guestId,
    reservation.checkInDate,
    reservation.checkOutDate,
  );
  syncPrepChecklistRows(guestId, reservationId);

  return { guestId, stayId: stay.id };
}

export function resolveWithNewGuest(
  reservationId: string,
  options?: { decidedBy?: string },
) {
  const reservation = getReservationById(reservationId);
  if (!reservation) {
    throw new ResolutionError("予約が見つかりません", "not_found");
  }
  if (reservation.guestResolutionStatus === "linked") {
    throw new ResolutionError("すでに紐付け済みです", "already_linked");
  }

  const guest = createGuest({
    displayName: reservation.bookerName,
    nameKana: reservation.guestNameKana,
    preferredCallName: reservation.bookerName,
    contactEmail: reservation.contactEmail,
    contactPhone: reservation.contactPhone,
  });

  if (options?.decidedBy) {
    recordRepeatMatchDecision({
      reservationId,
      status: "confirmed_different",
      decidedBy: options.decidedBy,
    });
    appendRepeatMatchDecisionLog({
      reservationId,
      action: "confirmed_different",
      decidedBy: options.decidedBy,
    });
  }

  markReservationLinked(reservationId, guest.id);
  const stay = ensureStayForReservation(
    reservationId,
    guest.id,
    reservation.checkInDate,
    reservation.checkOutDate,
  );

  return { guestId: guest.id, stayId: stay.id };
}