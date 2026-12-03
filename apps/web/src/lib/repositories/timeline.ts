import { eq } from "drizzle-orm";
import { getDb } from "@/db/client";
import { timelineEntries } from "@/db/schema";

export function listTimelineForGuest(guestId: string) {
  const db = getDb();
  return db
    .select()
    .from(timelineEntries)
    .where(eq(timelineEntries.guestId, guestId))
    .all()
    .filter((e) => e.visibility !== "hidden");
}

export function setTimelineHidden(entryId: string, hidden: boolean) {
  getDb()
    .update(timelineEntries)
    .set({ visibility: hidden ? "hidden" : "normal" })
    .where(eq(timelineEntries.id, entryId))
    .run();
}