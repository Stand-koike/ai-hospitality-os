import { enforceApiSession } from "@/lib/auth/enforce-api-session";
import { getCapturePromptById, updateCapturePromptStatus } from "@/lib/repositories/capture-prompts";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ id: string }> };

export async function POST(_request: Request, { params }: Props) {
  const auth = await enforceApiSession();
  if (auth instanceof Response) return auth;
  const { id } = await params;
  const prompt = getCapturePromptById(id);
  if (!prompt) {
    return Response.json({ error: "プロンプトが見つかりません" }, { status: 404 });
  }
  if (prompt.status !== "pending") {
    return Response.json({ prompt });
  }
  const updated = updateCapturePromptStatus(id, "dismissed");
  return Response.json({ prompt: updated });
}