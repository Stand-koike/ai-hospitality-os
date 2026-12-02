import { and, desc, gt, ne, or, sql, isNull } from "drizzle-orm";
import { guestMoments, handoffNotes } from "@/db/schema";
import type { HandoffPriority } from "@/db/schema";
import { getDb } from "@/db/client";
import { getGuestById } from "@/lib/repositories/guests";
import {
  resolveLastSeenAt,
  resolveShiftStart,
} from "@/lib/repositories/staff-shift";

export type UnreadHandoffItem = {
  kind: "handoff";
  id: string;
  guestId: string;
  guestName: string;
  body: string;
  priority: HandoffPriority;
  createdBy: string;
  recordedAt: string;
  acknowledgedAt: string | null;
};

export type UnreadMomentItem = {
  kind: "moment";
  id: string;
  guestId: string;
  guestName: string;
  summary: string;
  categoryId: string;
  createdBy: string;
  recordedAt: string;
};

export type UnreadFeedItem = UnreadHandoffItem | UnreadMomentItem;

export function buildUnreadFeed(input: {
  staffName: string;
  shiftStartedAt?: string;
}): { since: string; items: UnreadFeedItem[] } {
  const staff = input.staffName.trim();
  const shiftStart = resolveShiftStart(staff, input.shiftStartedAt);
  const lastSeen = resolveLastSeenAt(staff, shiftStart);
  const boundary =
    lastSeen > shiftStart ? lastSeen : shiftStart;

  const handoffs = getDb()
    .select()
    .from(handoffNotes)
    .where(
      and(
        gt(handoffNotes.recordedAt, boundary),
        ne(handoffNotes.createdBy, staff),
      ),
    )
    .orderBy(
      sql`CASE WHEN ${handoffNotes.priority} = 'action_required' THEN 0 ELSE 1 END`,
      desc(handoffNotes.recordedAt),
    )
    .all();

  const moments = getDb()
    .select()
    .from(guestMoments)
    .where(
      and(
        gt(guestMoments.recordedAt, boundary),
        or(isNull(guestMoments.createdBy), ne(guestMoments.createdBy, staff)),
      ),
    )
    .orderBy(desc(guestMoments.recordedAt))
    .all();

  const items: UnreadFeedItem[] = [];

  for (const h of handoffs) {
    const guest = getGuestById(h.guestId);
    items.push({
      kind: "handoff",
      id: h.id,
      guestId: h.guestId,
      guestName: guest?.displayName ?? "Guest",
      body: h.body,
      priority: h.priority,
      createdBy: h.createdBy,
      recordedAt: h.recordedAt,
      acknowledgedAt: h.acknowledgedAt,
    });
  }

  for (const m of moments) {
    if (m.createdBy === staff) continue;
    const guest = getGuestById(m.guestId);
    items.push({
      kind: "moment",
      id: m.id,
      guestId: m.guestId,
      guestName: guest?.displayName ?? "Guest",
      summary: m.summary,
      categoryId: m.categoryId,
      createdBy: m.createdBy ?? "スタッフ",
      recordedAt: m.recordedAt,
    });
  }

  items.sort((a, b) => {
    const aAction =
      a.kind === "handoff" && a.priority === "action_required" && !a.acknowledgedAt
        ? 0
        : 1;
    const bAction =
      b.kind === "handoff" && b.priority === "action_required" && !b.acknowledgedAt
        ? 0
        : 1;
    if (aAction !== bAction) return aAction - bAction;
    return b.recordedAt.localeCompare(a.recordedAt);
  });

  return { since: shiftStart, items };
}