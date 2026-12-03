import { enforceApiSession } from "@/lib/auth/enforce-api-session";
import { listGuestsWithStats } from "@/lib/guests/stats";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const auth = await enforceApiSession(request);
  if (auth instanceof Response) return auth;
  return Response.json({ guests: listGuestsWithStats() });
}
