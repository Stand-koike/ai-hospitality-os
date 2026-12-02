import { createHash } from "node:crypto";
import { MIN_MOMENTS_FOR_AI } from "@/lib/ai/constants";
import { THIN_AI_MESSAGE } from "@/lib/ai/cited-suggestions";
import { buildGuestSummary } from "@/lib/guests/summary";
import { totalMomentCount } from "@/lib/repositories/moments";
import { listReservations } from "@/lib/repositories/reservations";
import { listTimelineForGuest } from "@/lib/repositories/timeline";

export type AiSummarySource = "openai" | "stub" | "fallback";

export type AiSummaryResult = {
  text: string;
  source: AiSummarySource;
  /** F10: thin facts — no verbose stub */
  thinFacts?: boolean;
};

type AiContext = {
  displayName: string;
  completedStayCount: number;
  timelineSnippets: string[];
  reservationNotes: string[];
  currentStay: string | null;
};

function collectContext(guestId: string): AiContext | null {
  const summary = buildGuestSummary(guestId);
  if (!summary) return null;

  const timeline = listTimelineForGuest(guestId)
    .filter((e) => e.unlinkReview === 0 && e.visibility !== "hidden")
    .sort((a, b) => b.occurredAt.localeCompare(a.occurredAt))
    .slice(0, 8)
    .map((e) => e.body.trim())
    .filter(Boolean);

  const notes = listReservations()
    .filter((r) => r.guestId === guestId && r.notes?.trim())
    .map((r) => r.notes!.trim());

  const current = summary.currentReservation
    ? `${summary.currentReservation.checkInDate}〜${summary.currentReservation.checkOutDate}`
    : null;

  return {
    displayName: summary.displayName,
    completedStayCount: summary.completedStayCount,
    timelineSnippets: timeline,
    reservationNotes: notes,
    currentStay: current,
  };
}

function buildStubSummary(ctx: AiContext, guestId: string): string {
  const digest = createHash("sha256")
    .update(guestId)
    .digest("hex")
    .slice(0, 8);
  const lines: string[] = [
    `${ctx.displayName} さんに関する参考メモです（自動スタブ・${digest}）。`,
    `過去に完了した滞在は ${ctx.completedStayCount} 回記録されています。`,
  ];
  if (ctx.currentStay) {
    lines.push(`今回の予定は ${ctx.currentStay} です。`);
  }
  if (ctx.timelineSnippets.length > 0) {
    lines.push(
      `スタッフメモには「${ctx.timelineSnippets[0].slice(0, 80)}」などの記録があります。`,
    );
    if (ctx.timelineSnippets.length > 1) {
      lines.push("過去のメモを踏まえて、声かけの文脈づくりに使えます。");
    }
  } else {
    lines.push("Timeline にはまだメモが少ないため、接客後の気づきの記録が有効です。");
  }
  if (ctx.reservationNotes.length > 0) {
    lines.push(`予約メモ: ${ctx.reservationNotes[0].slice(0, 100)}`);
  }
  lines.push(
    "※ 接客指示・評価ではなく、理解の参考用です。最終判断はスタッフが行ってください。",
  );
  return lines.slice(0, 8).join("\n");
}

function resolveProvider(): "openai" | "stub" {
  const configured = (process.env.AI_PROVIDER ?? "").trim().toLowerCase();
  if (configured === "stub") return "stub";
  if (configured === "openai" && process.env.OPENAI_API_KEY?.trim()) {
    return "openai";
  }
  if (process.env.OPENAI_API_KEY?.trim() && configured !== "stub") {
    return "openai";
  }
  return "stub";
}

async function callOpenAi(ctx: AiContext): Promise<string> {
  const apiKey = process.env.OPENAI_API_KEY?.trim();
  if (!apiKey) throw new Error("missing OPENAI_API_KEY");
  const model = process.env.OPENAI_MODEL?.trim() || "gpt-4o-mini";

  const userContent = JSON.stringify(
    {
      guest: ctx.displayName,
      completedStays: ctx.completedStayCount,
      currentStay: ctx.currentStay,
      timelineNotes: ctx.timelineSnippets,
      reservationNotes: ctx.reservationNotes,
    },
    null,
    2,
  );

  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model,
      temperature: 0.4,
      messages: [
        {
          role: "system",
          content:
            "あなたは宿泊施設スタッフ向けの参考要約を書きます。3〜8文の日本語。過去の配慮・好みの参考のみ。接客指示・提案・評価・スコアは禁止。",
        },
        { role: "user", content: userContent },
      ],
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`OpenAI error: ${res.status} ${errText.slice(0, 200)}`);
  }

  const data = (await res.json()) as {
    choices?: { message?: { content?: string } }[];
  };
  const text = data.choices?.[0]?.message?.content?.trim();
  if (!text) throw new Error("empty OpenAI response");
  return text;
}

export async function generateGuestAiSummary(
  guestId: string,
): Promise<AiSummaryResult> {
  const ctx = collectContext(guestId);
  if (!ctx) {
    return { text: "ゲスト情報を読み込めませんでした。", source: "fallback" };
  }

  const momentCount = totalMomentCount(guestId);
  if (momentCount < MIN_MOMENTS_FOR_AI) {
    return {
      text: THIN_AI_MESSAGE,
      source: "stub",
      thinFacts: true,
    };
  }

  const stubText = buildStubSummary(ctx, guestId);
  const provider = resolveProvider();

  if (provider === "stub") {
    return { text: stubText, source: "stub" };
  }

  try {
    const text = await callOpenAi(ctx);
    return { text, source: "openai" };
  } catch {
    return { text: stubText, source: "fallback" };
  }
}