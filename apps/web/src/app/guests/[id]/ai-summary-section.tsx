import { generateTodaysGuestSummary } from "@/lib/ai/todays-guest-summary";
import { formatFacilityDate } from "@/lib/time/format-facility";

type Props = { guestId: string };

const SOURCE_LABEL: Record<string, string> = {
  deterministic: "記録に基づく要約（自動）",
  openai: "記録に基づく要約（AI）",
  fallback: "記録に基づく要約（自動・API 未使用）",
};

export async function AiSummarySection({ guestId }: Props) {
  const summary = await generateTodaysGuestSummary(guestId);

  return (
    <section className="mt-4 rounded-xl border border-indigo-100 bg-indigo-50/50 p-4">
      <h2 className="font-medium text-indigo-950">今日のまとめ</h2>
      <p className="mt-1 text-xs text-indigo-800/80">
        {summary.phaseLabel} · {SOURCE_LABEL[summary.source] ?? summary.source}
      </p>
      <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-zinc-800">
        {summary.text}
      </p>
      {summary.citations.length > 0 && (
        <ul className="mt-4 space-y-2 border-l-2 border-indigo-200 pl-3 text-xs text-zinc-600">
          {summary.citations.map((c, i) => (
            <li key={`${c.recordedAt}-${i}`}>
              <span className="text-indigo-800">{c.categoryLabel}</span>{" "}
              {formatFacilityDate(c.recordedAt)} — 「{c.excerpt}」
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}