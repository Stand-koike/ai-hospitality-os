import { enforceApiSession } from "@/lib/auth/enforce-api-session";
import { markCheckInComplete } from "@/lib/profiling/check-in-complete";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ id: string }> };

export async function POST(_request: Request, { params }: Props) {
  const auth = await enforceApiSession();
  if (auth instanceof Response) return auth;
  const { id } = await params;
  const result = markCheckInComplete(id);
  if (!result.ok) {
    return Response.json({ error: result.error }, { status: 400 });
  }
  return Response.json({ prompt: result.prompt });
}