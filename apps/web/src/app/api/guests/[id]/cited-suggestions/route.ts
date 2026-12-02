import { enforceApiSession } from "@/lib/auth/enforce-api-session";
import { generateCitedSuggestions } from "@/lib/ai/cited-suggestions";
import { getGuestById } from "@/lib/repositories/guests";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: Props) {
  const auth = await enforceApiSession();
  if (auth instanceof Response) return auth;
  const { id } = await params;
  const guest = getGuestById(id);
  if (!guest) {
    return Response.json({ error: "お客様が見つかりません" }, { status: 404 });
  }
  const result = await generateCitedSuggestions(id);
  return Response.json(result);
}