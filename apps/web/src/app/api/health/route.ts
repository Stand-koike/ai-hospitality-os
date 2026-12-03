import { enforceApiSession } from "@/lib/auth/enforce-api-session";
import { sql } from "drizzle-orm";
import { getDb } from "@/db/client";
import { guests } from "@/db/schema";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await enforceApiSession();
  if (auth instanceof Response) return auth;
  const db = getDb();
  const guestCount = db.select({ count: sql<number>`count(*)` }).from(guests).get();
  return Response.json({
    ok: true,
    phase: 1,
    step: 8,
    implementationNote: "Steps 1–8 complete; Paper Output is Step 9",
    guests: guestCount?.count ?? 0,
  });
}
