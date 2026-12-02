import { listDecisionLogForReservation } from "@/lib/repositories/decision-log";
import { ResolutionError } from "./errors";

function linkerForReservation(reservationId: string): string | null {
  const row = listDecisionLogForReservation(reservationId).find(
    (r) => r.action === "confirmed_same",
  );
  return row?.decidedBy ?? null;
}

function isAdmin(actor: string): boolean {
  const list = (process.env.STAFF_ADMIN_NAMES ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  return list.includes(actor);
}

export function assertCanUnlinkReservation(
  reservationId: string,
  sessionStaff: string,
  actorName?: string,
) {
  const actor = actorName?.trim() || sessionStaff.trim();
  if (!actor || actor === "スタッフ") {
    throw new ResolutionError(
      "共有 PIN 利用時は解除の判断者名を入力してください。",
      "invalid",
    );
  }
  const linker = linkerForReservation(reservationId);
  if (linker && linker !== actor && !isAdmin(actor)) {
    throw new ResolutionError(
      `${linker} さんが紐付けを確定済みです。解除するには本人または管理者のみ可能です。`,
      "forbidden",
    );
  }
}

export function linkerLabelForReservation(reservationId: string): string | null {
  return linkerForReservation(reservationId);
}