import { and, eq } from "drizzle-orm";
import type { CapturePromptKind, CapturePromptStatus } from "@/db/schema";
import { capturePromptState } from "@/db/schema";
import { getDb } from "@/db/client";
import { newId } from "@/lib/ids";
import { nowIso } from "@/lib/time";

export function createCapturePrompt(
  guestId: string,
  reservationId: string,
  promptKind: CapturePromptKind,
  dueOn: string,
) {
  const db = getDb();
  const existing = db
    .select()
    .from(capturePromptState)
    .where(
      and(
        eq(capturePromptState.guestId, guestId),
        eq(capturePromptState.reservationId, reservationId),
        eq(capturePromptState.promptKind, promptKind),
        eq(capturePromptState.dueOn, dueOn),
      ),
    )
    .get();
  if (existing) return existing;

  const row = {
    id: newId(),
    guestId,
    reservationId,
    promptKind,
    status: "pending" as CapturePromptStatus,
    dueOn,
    completedAt: null,
    updatedAt: nowIso(),
  };
  db.insert(capturePromptState).values(row).run();
  return row;
}

export function getCapturePromptById(id: string) {
  const db = getDb();
  return db
    .select()
    .from(capturePromptState)
    .where(eq(capturePromptState.id, id))
    .get();
}

export function getCapturePromptForReservation(
  guestId: string,
  reservationId: string,
  promptKind: CapturePromptKind,
  dueOn: string,
) {
  const db = getDb();
  return db
    .select()
    .from(capturePromptState)
    .where(
      and(
        eq(capturePromptState.guestId, guestId),
        eq(capturePromptState.reservationId, reservationId),
        eq(capturePromptState.promptKind, promptKind),
        eq(capturePromptState.dueOn, dueOn),
      ),
    )
    .get();
}

export function listPendingPromptsForGuest(guestId: string, dueOn: string) {
  const db = getDb();
  return db
    .select()
    .from(capturePromptState)
    .where(
      and(
        eq(capturePromptState.guestId, guestId),
        eq(capturePromptState.dueOn, dueOn),
        eq(capturePromptState.status, "pending"),
      ),
    )
    .all();
}

export function updateCapturePromptStatus(
  id: string,
  status: CapturePromptStatus,
) {
  const db = getDb();
  const completedAt = status === "completed" ? nowIso() : null;
  db.update(capturePromptState)
    .set({ status, completedAt, updatedAt: nowIso() })
    .where(eq(capturePromptState.id, id))
    .run();
  return getCapturePromptById(id);
}