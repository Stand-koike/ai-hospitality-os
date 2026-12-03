import { eq, ne } from "drizzle-orm";
import { getDb } from "@/db/client";
import { guests } from "@/db/schema";
import { newId } from "@/lib/ids";
import { nowIso } from "@/lib/time";
import { DETACHED_GUEST_ID } from "@/lib/guests/detached-guest";

export type NewGuestInput = {
  displayName: string;
  nameKana?: string | null;
  nameAliases?: string | null;
  preferredCallName?: string | null;
  contactEmail?: string | null;
  contactPhone?: string | null;
};

export function createGuest(input: NewGuestInput) {
  const db = getDb();
  const ts = nowIso();
  const row = {
    id: newId(),
    displayName: input.displayName,
    nameKana: input.nameKana?.trim() || null,
    nameAliases: input.nameAliases ?? null,
    preferredCallName: input.preferredCallName?.trim() || null,
    contactEmail: input.contactEmail ?? null,
    contactPhone: input.contactPhone ?? null,
    createdAt: ts,
    updatedAt: ts,
  };
  db.insert(guests).values(row).run();
  return row;
}

export function getGuestById(id: string) {
  if (id === DETACHED_GUEST_ID) return undefined;
  const db = getDb();
  return db.select().from(guests).where(eq(guests.id, id)).get();
}

export function listGuests() {
  const db = getDb();
  return db
    .select()
    .from(guests)
    .where(ne(guests.id, DETACHED_GUEST_ID))
    .all();
}

export function updateGuest(
  id: string,
  patch: Partial<
    Pick<
      NewGuestInput,
      | "displayName"
      | "nameKana"
      | "nameAliases"
      | "preferredCallName"
      | "contactEmail"
      | "contactPhone"
    >
  >,
) {
  const db = getDb();
  db.update(guests)
    .set({
      ...patch,
      contactEmail: patch.contactEmail ?? undefined,
      contactPhone: patch.contactPhone ?? undefined,
      updatedAt: nowIso(),
    })
    .where(eq(guests.id, id))
    .run();
  return getGuestById(id);
}
