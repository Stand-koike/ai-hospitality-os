import { generateGuestAiSummary } from "@/lib/ai/guest-summary";

type Props = { guestId: string };

const SOURCE_LABEL: Record<string, string> = {
  openai: "AI 生成（参考）",
  stub: "参考要約（スタブ）",
  fallback: "参考要約（スタブ・API 未使用）",
};

export async function AiSummarySection({ guestId }: Props) {
  const { text, source } = await generateGuestAiSummary(guestId);

  return (
    <section className="mt-4 rounded-xl border border-indigo-100 bg-indigo-50/50 p-4">
      <h2 className="font-medium text-indigo-950">AI 参考要約</h2>
      <p className="mt-1 text-xs text-indigo-800/80">{SOURCE_LABEL[source]}</p>
      <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-zinc-800">
        {text}
      </p>
    </section>
  );
}