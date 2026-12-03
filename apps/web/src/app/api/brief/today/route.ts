import { buildTodaysBrief } from "@/lib/brief/today";
import { enforceApiSession } from "@/lib/auth/enforce-api-session";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const auth = await enforceApiSession(request);
  if (auth instanceof Response) return auth;
  return Response.json(buildTodaysBrief());
}
