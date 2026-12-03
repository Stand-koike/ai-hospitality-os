import { desc, gt } from "drizzle-orm";
import { guestMoments, handoffNotes } from "@/db/schema";
import type { HandoffPriority } from "@/db/schema";
import { getDb } from "@/db/client";
import { getGuestById } from "@/lib/repositories/guests";
import {
  ensureStaffProfileOnLogin,
  isContentUnread,
  markItemRead,
  normalizeStaffName,
} from "@/lib/repositories/staff-read";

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

function sortUnread(items: UnreadFeedItem[]): UnreadFeedItem[] {
  return [...items].sort((a, b) => {
    const aAction =
      a.kind === "handoff" && a.priority === "action_required" ? 0 : 1;
    const bAction =
      b.kind === "handoff" && b.priority === "action_required" ? 0 : 1;
    if (aAction !== bAction) return aAction - bAction;
    return b.recordedAt.localeCompare(a.recordedAt);
  });
}

export function buildUnreadFeed(staffName: string): UnreadFeedItem[] {
  const staff = normalizeStaffName(staffName);
  ensureStaffProfileOnLogin(staff);
  const firstLogin = ensureStaffProfileOnLogin(staff).firstLoginAt;

  const handoffs = getDb()
    .select()
    .from(handoffNotes)
    .where(gt(handoffNotes.recordedAt, firstLogin))
    .orderBy(desc(handoffNotes.recordedAt))
    .all();

  const moments = getDb()
    .select()
    .from(guestMoments)
    .where(gt(guestMoments.recordedAt, firstLogin))
    .orderBy(desc(guestMoments.recordedAt))
    .all();

  const items: UnreadFeedItem[] = [];

  for (const h of handoffs) {
    if (
      !isContentUnread({
        staffName: staff,
        createdBy: h.createdBy,
        recordedAt: h.recordedAt,
        kind: "handoff",
        itemId: h.id,
      })
    ) {
      continue;
    }
    const guest = getGuestById(h.guestId);
    items.push({
      kind: "handoff",
      id: h.id,
      guestId: h.guestId,
      guestName: guest?.displayName ?? "お客様",
      body: h.body,
      priority: h.priority,
      createdBy: h.createdBy,
      recordedAt: h.recordedAt,
      acknowledgedAt: h.acknowledgedAt,
    });
  }

  for (const m of moments) {
    if (m.visibility !== "normal") continue;
    if (
      !isContentUnread({
        staffName: staff,
        createdBy: m.createdBy,
        recordedAt: m.recordedAt,
        kind: "moment",
        itemId: m.id,
      })
    ) {
      continue;
    }
    const guest = getGuestById(m.guestId);
    items.push({
      kind: "moment",
      id: m.id,
      guestId: m.guestId,
      guestName: guest?.displayName ?? "お客様",
      summary: m.summary,
      categoryId: m.categoryId,
      createdBy: m.createdBy ?? "スタッフ",
      recordedAt: m.recordedAt,
    });
  }

  return sortUnread(items);
}

export function countUnread(staffName: string): number {
  return buildUnreadFeed(staffName).length;
}

export function markAllUnreadRead(staffName: string): number {
  const items = buildUnreadFeed(staffName);
  for (const item of items) {
    markItemRead(staffName, item.kind, item.id);
  }
  return items.length;
}