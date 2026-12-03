import { getFacilityToday } from "@/lib/brief/timezone";
import { guestCallName } from "@/lib/guests/display-name";
import { getCategoryDef } from "@/lib/moments/categories";
import { listMomentsForGuest } from "@/lib/repositories/moments";
import { listReservations } from "@/lib/repositories/reservations";
import { buildGuestSummary } from "@/lib/guests/summary";

export type StayPhase = "arrival" | "in_stay" | "breakfast" | "departure";

export type SummaryCitation = {
  categoryLabel: string;
  excerpt: string;
  recordedAt: string;
};

export type TodaysGuestSummary = {
  phase: StayPhase;
  phaseLabel: string;
  text: string;
  citations: SummaryCitation[];
  source: "deterministic" | "openai" | "fallback";
};

const INTERNAL_CODE_RE = /\b(?:ebi|kani|komugi|item_code|allergen_code)\b/i;

function resolvePhase(
  today: string,
  checkIn: string | null,
  checkOut: string | null,
): { phase: StayPhase; phaseLabel: string } {
  if (!checkIn) {
    return { phase: "in_stay", phaseLabel: "本日の接客" };
  }
  if (today === checkIn) {
    return { phase: "arrival", phaseLabel: "到着日" };
  }
  if (checkOut && today === checkOut) {
    return { phase: "departure", phaseLabel: "出発日" };
  }
  if (checkOut && today > checkIn && today < checkOut) {
    return { phase: "breakfast", phaseLabel: "滞在中（朝食・日中）" };
  }
  if (today < checkIn) {
    return { phase: "arrival", phaseLabel: "到着前" };
  }
  return { phase: "in_stay", phaseLabel: "本日の接客" };
}

function activeReservation(guestId: string) {
  const summary = buildGuestSummary(guestId);
  if (!summary?.currentReservation) return null;
  return summary.currentReservation;
}

function buildCitations(guestId: string, limit = 6): SummaryCitation[] {
  const moments = listMomentsForGuest(guestId)
    .filter((m) => m.visibility !== "hidden")
    .sort((a, b) => b.occurredAt.localeCompare(a.occurredAt))
    .slice(0, limit);
  return moments.map((m) => ({
    categoryLabel: getCategoryDef(m.categoryId)?.label ?? "記録",
    excerpt: m.summary.trim(),
    recordedAt: m.recordedAt,
  }));
}

function assertNoInternalCodes(text: string) {
  if (INTERNAL_CODE_RE.test(text)) {
    throw new Error("internal_code_leak");
  }
}

/** API キーなしでも同じ形で返す決定的要約 */
export function buildDeterministicTodaysSummary(
  guestId: string,
  today = getFacilityToday(),
): TodaysGuestSummary {
  const reservation = activeReservation(guestId);
  const { phase, phaseLabel } = resolvePhase(
    today,
    reservation?.checkInDate ?? null,
    reservation?.checkOutDate ?? null,
  );
  const callName = guestCallName(guestId, reservation);
  const citations = buildCitations(guestId);

  const lines: string[] = [
    `${callName} さん（${phaseLabel}）— 記録に基づく本日のまとめです。`,
  ];

  if (citations.length === 0) {
    lines.push("まだ一言記録がありません。チェックイン後の気づきを残すと次のシフトに届きます。");
  } else {
    for (const c of citations) {
      lines.push(`・${c.categoryLabel}「${c.excerpt}」`);
    }
  }

  const notes = listReservations()
    .filter((r) => r.guestId === guestId && r.notes?.trim())
    .map((r) => r.notes!.trim());
  if (notes[0]) {
    lines.push(`予約メモより: 「${notes[0].slice(0, 100)}」`);
  }

  lines.push("※ 記載のない提案はしていません。食べられないものは別枠で表示します。");

  const text = lines.join("\n");
  assertNoInternalCodes(text);

  return { phase, phaseLabel, text, citations, source: "deterministic" };
}

async function callOpenAiSummary(
  guestId: string,
  base: TodaysGuestSummary,
): Promise<string> {
  const apiKey = process.env.OPENAI_API_KEY?.trim();
  if (!apiKey) throw new Error("missing OPENAI_API_KEY");
  const model = process.env.OPENAI_MODEL?.trim() || "gpt-4o-mini";
  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model,
      temperature: 0.2,
      messages: [
        {
          role: "system",
          content:
            "宿泊施設スタッフ向け「今日のまとめ」。日本語3〜8文。入力の記録のみを引用し、新しい提案・接客指示は禁止。内部コードや英語の食材コードは出力しない。",
        },
        {
          role: "user",
          content: JSON.stringify(
            {
              phase: base.phaseLabel,
              citations: base.citations,
            },
            null,
            2,
          ),
        },
      ],
    }),
  });
  if (!res.ok) throw new Error(`openai_http_${res.status}`);
  const data = (await res.json()) as {
    choices?: { message?: { content?: string } }[];
  };
  const text = data.choices?.[0]?.message?.content?.trim();
  if (!text) throw new Error("empty_openai");
  assertNoInternalCodes(text);
  return text;
}

export async function generateTodaysGuestSummary(
  guestId: string,
): Promise<TodaysGuestSummary> {
  const base = buildDeterministicTodaysSummary(guestId);
  const provider = (process.env.AI_PROVIDER ?? "stub").trim().toLowerCase();
  const hasKey = !!process.env.OPENAI_API_KEY?.trim();
  if (provider === "openai" && hasKey) {
    try {
      const text = await callOpenAiSummary(guestId, base);
      return { ...base, text, source: "openai" };
    } catch {
      return { ...base, source: "fallback" };
    }
  }
  return base;
}

/** 準備リスト用の1段落 */
export function todaysSummaryOneLine(guestId: string): string {
  const s = buildDeterministicTodaysSummary(guestId);
  return s.text.split("\n").slice(0, 3).join(" ");
}