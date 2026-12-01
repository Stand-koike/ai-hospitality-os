import { sql } from "drizzle-orm";
import { getDb } from "@/db/client";
import { guests } from "@/db/schema";

export const dynamic = "force-dynamic";

export async function GET() {
  const db = getDb();
  const guestCount = db.select({ count: sql<number>`count(*)` }).from(guests).get();
  return Response.json({
    ok: true,
    phase: 1,
    step: 7,
    implementationNote: "Steps 1–7 complete; AI Summary & Paper are Step 8–9",
    guests: guestCount?.count ?? 0,
  });
}
