import { createHash } from "node:crypto";
import { MIN_MOMENTS_FOR_AI } from "@/lib/ai/constants";
import type { AiSummarySource } from "@/lib/ai/guest-summary";
import { getSeasonalContext } from "@/lib/profiling/seasonal-rules";
import { listMomentsForGuest } from "@/lib/repositories/moments";
import { listTimelineForGuest } from "@/lib/repositories/timeline";
import { getPartyByReservationId, listPastPartiesForGuest } from "@/lib/repositories/party";
import { buildGuestSummary } from "@/lib/guests/summary";
import {
  isExactAllergyNegationOnly,
  isSpecificAllergenNegationOnly,
} from "@/lib/moments/safety";
import {
  buildStructuredSafetyHeaderLines,
  structuredLinesFromAllergy,
} from "@/lib/allergies/structured-lines";
import { freeTextMaySuggestAllergyCheck } from "@/lib/allergies/catalog";
import { listGuestAllergies } from "@/lib/repositories/guest-allergies";

export type CitationRef = {
  sourceKind: "guest_moment" | "staff_note" | "seasonal_rule";
  sourceId: string;
  occurredAt: string;
  excerpt: string;
};

export type CitedSuggestion = {
  id: string;
  text: string;
  citations: CitationRef[];
};

export type CitedSuggestionsResult = {
  eligible: boolean;
  momentCount: number;
  minRequired: number;
  suggestions: CitedSuggestion[];
  source: AiSummarySource;
  thinMessage: string | null;
};

function momentCitation(m: {
  id: string;
  occurredAt: string;
  summary: string;
}): CitationRef {
  return {
    sourceKind: "guest_moment",
    sourceId: m.id,
    occurredAt: m.occurredAt,
    excerpt: m.summary.slice(0, 120),
  };
}

function momentEligibleForPreferenceSuggestion(
  m: ReturnType<typeof listMomentsForGuest>[0],
): boolean {
  if (m.categoryId === "health_allergy") return false;
  if (isExactAllergyNegationOnly(m.summary) || isSpecificAllergenNegationOnly(m.summary)) {
    return false;
  }
  if (freeTextMaySuggestAllergyCheck(m.summary)) return false;
  if (/アレルギー|重度（本人|アナフィ/i.test(m.summary)) return false;
  return true;
}

function buildStubSuggestions(
  guestId: string,
  checkInDate: string | null,
  moments: ReturnType<typeof listMomentsForGuest>,
): CitedSuggestion[] {
  const byCategory = new Map(moments.map((m) => [m.categoryId, m]));
  const out: CitedSuggestion[] = [];
  const salt = createHash("sha256").update(guestId).digest("hex").slice(0, 6);

  const allergyRows = listGuestAllergies(guestId);
  const careBits = allergyRows
    .flatMap((r) => structuredLinesFromAllergy(r))
    .map((l) => l.headerLine.replace(/^【安全】/u, "").trim());
  if (careBits.length > 0) {
    out.push({
      id: `s-${salt}-structured-allergy`,
      text: `配慮すべき点: ${careBits.join(" / ")}`,
      citations: allergyRows.slice(0, 3).map((a) => ({
        sourceKind: "guest_moment",
        sourceId: a.id,
        occurredAt: a.recordedAt,
        excerpt: careBits[0] ?? "アレルギー",
      })),
    });
  }

  const avoid = [...moments].find(
    (m) => m.categoryId === "avoid_dislikes" && momentEligibleForPreferenceSuggestion(m),
  );
  if (avoid) {
    out.push({
      id: `s-${salt}-avoid`,
      text: "過去の記録では配慮すべき点があります。声かけの前に引用メモを確認してください。",
      citations: [momentCitation(avoid)],
    });
  }

  const food = [...moments].find(
    (m) => m.categoryId === "food_drink" && momentEligibleForPreferenceSuggestion(m),
  );
  if (food) {
    out.push({
      id: `s-${salt}-food`,
      text: `食事・飲み物の好みが残されています（${food.summary}）。夕食・朝食の確認に使えます。`,
      citations: [momentCitation(food)],
    });
  }

  const citeMoment = moments.find(
    (m) =>
      !isExactAllergyNegationOnly(m.summary) &&
      !isSpecificAllergenNegationOnly(m.summary),
  );
  if (checkInDate && citeMoment) {
    const seasonal = getSeasonalContext(checkInDate);
    const rule = seasonal.rules[0];
    out.push({
      id: `s-${salt}-season`,
      text: `${rule.excerpt} 過去のゲスト記録と合わせて声かけの参考にしてください。`,
      citations: [
        momentCitation(citeMoment),
        {
          sourceKind: "seasonal_rule",
          sourceId: rule.ruleId,
          occurredAt: `${checkInDate}T00:00:00.000Z`,
          excerpt: rule.excerpt,
        },
      ],
    });
  }

  const conv = byCategory.get("conversation_interests");
  if (conv && out.length < 4) {
    out.push({
      id: `s-${salt}-conv`,
      text: "会話の糸口として、引用の趣味・話題メモを利用できます。",
      citations: [momentCitation(conv)],
    });
  }

  return out.slice(0, 5);
}

function resolveProvider(): "openai" | "stub" {
  const configured = (process.env.AI_PROVIDER ?? "").trim().toLowerCase();
  if (configured === "stub") return "stub";
  if (configured === "openai" && process.env.OPENAI_API_KEY?.trim()) {
    return "openai";
  }
  if (process.env.OPENAI_API_KEY?.trim()) return "openai";
  return "stub";
}

export const THIN_AI_MESSAGE =
  "記録が3件未満のため、出典付きの AI 提案は表示していません。予約メモと接客メモを確認し、接客後に気づきを残してください。";

export async function generateCitedSuggestions(
  guestId: string,
): Promise<CitedSuggestionsResult> {
  const moments = listMomentsForGuest(guestId).filter(
    (m) => m.unlinkReview === 0,
  );
  void listTimelineForGuest(guestId).filter((t) => t.unlinkReview === 0);
  const momentCount = moments.length;
  const summary = buildGuestSummary(guestId);

  if (momentCount < MIN_MOMENTS_FOR_AI) {
    return {
      eligible: false,
      momentCount,
      minRequired: MIN_MOMENTS_FOR_AI,
      suggestions: [],
      source: "stub",
      thinMessage: THIN_AI_MESSAGE,
    };
  }

  const checkIn = summary?.currentReservation?.checkInDate ?? null;
  const stub = buildStubSuggestions(guestId, checkIn, moments);
  const provider = resolveProvider();

  if (provider === "stub") {
    return {
      eligible: true,
      momentCount,
      minRequired: MIN_MOMENTS_FOR_AI,
      suggestions: stub,
      source: "stub",
      thinMessage: null,
    };
  }

  try {
    const text = await callOpenAiCited(guestId, moments, checkIn);
    return parseOpenAiCited(text, moments, stub);
  } catch {
    return {
      eligible: true,
      momentCount,
      minRequired: MIN_MOMENTS_FOR_AI,
      suggestions: stub,
      source: "fallback",
      thinMessage: null,
    };
  }
}

async function callOpenAiCited(
  guestId: string,
  moments: ReturnType<typeof listMomentsForGuest>,
  checkIn: string | null,
): Promise<string> {
  const apiKey = process.env.OPENAI_API_KEY?.trim();
  if (!apiKey) throw new Error("missing key");
  const model = process.env.OPENAI_MODEL?.trim() || "gpt-4o-mini";
  const notes = listTimelineForGuest(guestId)
    .filter((e) => e.unlinkReview === 0)
    .slice(0, 5)
    .map((e) => ({ id: e.id, body: e.body, at: e.occurredAt }));
    const party = summaryPartyContext(guestId);

  const payload = {
    checkIn,
    season: checkIn ? getSeasonalContext(checkIn).rules : null,
    moments: moments.map((m) => ({
      id: m.id,
      category: m.categoryId,
      summary: m.summary,
      at: m.occurredAt,
    })),
    staffNotes: notes,
    party,
  };

  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model,
      temperature: 0.3,
      messages: [
        {
          role: "system",
          content:
            'JSON のみ返す。形式: {"suggestions":[{"text":"...","momentIds":["id"]}]}. 各textは日本語1〜2文。momentIdsは必須。評価・接客指示・ランク禁止。季節・同行・背景は入力momentsのidのみ引用。',
        },
        { role: "user", content: JSON.stringify(payload) },
      ],
    }),
  });
  if (!res.ok) throw new Error("openai error");
  const data = (await res.json()) as {
    choices?: { message?: { content?: string } }[];
  };
  return data.choices?.[0]?.message?.content?.trim() ?? "";
}

function summaryPartyContext(guestId: string) {
  const summary = buildGuestSummary(guestId);
  const rid = summary?.currentReservation?.id;
  const current = rid ? getPartyByReservationId(rid) : null;
  const past = listPastPartiesForGuest(guestId, rid ?? undefined).slice(0, 3);
  return { current, past };
}

function parseOpenAiCited(
  raw: string,
  moments: ReturnType<typeof listMomentsForGuest>,
  fallback: CitedSuggestion[],
): CitedSuggestionsResult {
  try {
    const json = JSON.parse(raw) as {
      suggestions?: { text?: string; momentIds?: string[] }[];
    };
    const byId = new Map(moments.map((m) => [m.id, m]));
    const suggestions: CitedSuggestion[] = [];
    for (const [i, s] of (json.suggestions ?? []).entries()) {
      if (!s.text?.trim()) continue;
      const refs: CitationRef[] = [];
      for (const id of s.momentIds ?? []) {
        const m = byId.get(id);
        if (m) refs.push(momentCitation(m));
      }
      if (refs.length === 0) continue;
      suggestions.push({
        id: `openai-${i}`,
        text: s.text.trim(),
        citations: refs,
      });
    }
    if (suggestions.length === 0) throw new Error("empty");
    return {
      eligible: true,
      momentCount: moments.length,
      minRequired: MIN_MOMENTS_FOR_AI,
      suggestions,
      source: "openai",
      thinMessage: null,
    };
  } catch {
    return {
      eligible: true,
      momentCount: moments.length,
      minRequired: MIN_MOMENTS_FOR_AI,
      suggestions: fallback,
      source: "fallback",
      thinMessage: null,
    };
  }
}