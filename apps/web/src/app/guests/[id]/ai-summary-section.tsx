import { generateCitedSuggestions } from "@/lib/ai/cited-suggestions";
import { generateGuestAiSummary } from "@/lib/ai/guest-summary";

type Props = { guestId: string };

const SOURCE_LABEL: Record<string, string> = {
  openai: "AI 提案（参考・出典付き）",
  stub: "AI 提案（スタブ・出典付き）",
  fallback: "AI 提案（スタブ・出典付き）",
};

import { formatFacilityDate } from "@/lib/time/format-facility";

export async function AiSummarySection({ guestId }: Props) {
  const cited = await generateCitedSuggestions(guestId);
  const legacy = await generateGuestAiSummary(guestId);

  if (!cited.eligible) {
    return (
      <section className="mt-4 rounded-xl border border-zinc-200 bg-zinc-50 p-4">
        <h2 className="font-medium text-zinc-800">AI 参考</h2>
        <p className="mt-2 text-sm leading-relaxed text-zinc-700">
          {cited.thinMessage ?? legacy.text}
        </p>
        <p className="mt-2 text-xs text-zinc-500">
          ファクト {cited.momentCount} / {cited.minRequired} 件
        </p>
      </section>
    );
  }

  return (
    <section className="mt-4 rounded-xl border border-indigo-100 bg-indigo-50/50 p-4">
      <h2 className="font-medium text-indigo-950">AI 提案（出典付き）</h2>
      <p className="mt-1 text-xs text-indigo-800/80">
        {SOURCE_LABEL[cited.source] ?? cited.source}
      </p>
      <ul className="mt-3 space-y-4 text-sm text-zinc-800">
        {cited.suggestions.map((s) => (
          <li key={s.id}>
            <p className="leading-relaxed">{s.text}</p>
            <ul className="mt-2 space-y-1 border-l-2 border-indigo-200 pl-3 text-xs text-zinc-600">
              {s.citations.map((c) => (
                <li key={`${s.id}-${c.sourceId}`}>
                  <span className="font-mono text-indigo-800">
                    {c.sourceKind === "guest_moment"
                      ? "Moment"
                      : c.sourceKind === "seasonal_rule"
                        ? "季節ルール"
                        : "メモ"}
                  </span>{" "}
                  {formatFacilityDate(c.occurredAt)} · {c.sourceId.slice(0, 8)}…
                  — 「{c.excerpt}」
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
      {legacy.thinFacts ? null : (
        <details className="mt-4 text-xs text-zinc-500">
          <summary className="cursor-pointer">従来の要約スタブ（参考）</summary>
          <p className="mt-2 whitespace-pre-wrap">{legacy.text}</p>
        </details>
      )}
    </section>
  );
}