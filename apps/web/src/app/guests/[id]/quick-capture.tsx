"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useLiveCaptureHints } from "./use-live-capture-hints";
import type { MomentCategoryDef } from "@/lib/moments/categories";
import type { AllergyRegistrationHint } from "@/lib/allergies/registration-hint";
import type { DietaryRegistrationHint } from "@/lib/dietary/registration-hint";
import { CaptureHintBanner } from "./capture-hint-banner";

type Props = {
  guestId: string;
  relatedReservationId: string | null;
  categories: MomentCategoryDef[];
  initialCategoryId?: string | null;
};

export function QuickCapture({
  guestId,
  relatedReservationId,
  categories,
  initialCategoryId,
}: Props) {
  const router = useRouter();
  const [categoryId, setCategoryId] = useState<string | null>(
    initialCategoryId ?? null,
  );
  const [subjectWho, setSubjectWho] = useState("本人");
  const [draftSummary, setDraftSummary] = useState("");
  const { hints: liveHints, clear: clearHints, absorbServerHints } =
    useLiveCaptureHints(guestId, draftSummary);
  const [companionName, setCompanionName] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [captureHints, setCaptureHints] = useState<{
    allergy: AllergyRegistrationHint | null;
    dietary: DietaryRegistrationHint | null;
  } | null>(null);

  const active = categories.find((c) => c.id === categoryId);

  async function saveMoment(summary: string, presetKey?: string) {
    if (!categoryId) return;
    setLoading(true);
    setError(null);
    setCaptureHints(null);
    const res = await fetch(`/api/guests/${guestId}/moments`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        categoryId,
        summary,
        presetKey,
        relatedReservationId: relatedReservationId ?? undefined,
        subjectWho:
          categoryId === "health_allergy"
            ? subjectWho === "同行者名"
              ? companionName.trim() || "同行者（名前未記入）"
              : subjectWho
            : undefined,
      }),
    });
    const data = (await res.json()) as {
      error?: string;
      captureHints?: {
        allergy: AllergyRegistrationHint | null;
        dietary: DietaryRegistrationHint | null;
      };
    };
    setLoading(false);
    if (!res.ok) {
      setError(data.error ?? "保存に失敗しました");
      return;
    }
    if (data.captureHints) {
      setCaptureHints(data.captureHints);
      absorbServerHints(data.captureHints);
    }
    setCategoryId(null);
    router.refresh();
  }

  return (
    <div className="mt-3">
      <p className="text-xs text-zinc-500">
        クイックキャプチャ（カテゴリ → プリセットで 3 タップ）
      </p>
      <div className="mt-2 flex flex-wrap gap-2">
        {categories.map((c) => (
          <button
            key={c.id}
            type="button"
            disabled={loading}
            onClick={() => setCategoryId(c.id === categoryId ? null : c.id)}
            className={`min-h-10 touch-manipulation rounded-full px-4 py-2 text-sm ${
              categoryId === c.id
                ? "bg-zinc-900 text-white"
                : "border border-zinc-300 bg-white text-zinc-800"
            }`}
          >
            {c.label}
          </button>
        ))}
      </div>
      {active?.id === "health_allergy" && (
        <div className="mt-3 space-y-2">
          <p className="text-xs text-zinc-600">誰の記録ですか？</p>
          <select
            value={subjectWho}
            onChange={(e) => setSubjectWho(e.target.value)}
            className="min-h-11 w-full rounded-lg border border-zinc-300 px-3 text-sm"
          >
            <option value="本人">本人</option>
            <option value="同行者名">同行者（名前を入力）</option>
            <option value="不明">不明</option>
          </select>
          {subjectWho === "同行者名" && (
            <input
              value={companionName}
              onChange={(e) => setCompanionName(e.target.value)}
              placeholder="同行者のお名前"
              className="min-h-11 w-full rounded-lg border border-zinc-300 px-3 text-sm"
            />
          )}
        </div>
      )}
      {active && (
        <>
        <input
          type="text"
          value={draftSummary}
          onChange={(e) => setDraftSummary(e.target.value)}
          placeholder="自由入力（入力中にヒントが出ます）"
          className="mt-3 w-full min-h-11 rounded-lg border border-zinc-300 px-3 text-sm"
        />
        <div className="mt-3 flex flex-wrap gap-2">
          {active.presets.map((p) => (
            <button
              key={p.key}
              type="button"
              disabled={loading}
              onMouseEnter={() => setDraftSummary(p.summary)}
              onFocus={() => setDraftSummary(p.summary)}
              onClick={() => saveMoment(p.summary, p.key)}
              className="min-h-11 touch-manipulation rounded-lg border border-violet-200 bg-violet-50 px-3 py-2 text-left text-sm text-violet-950 hover:bg-violet-100"
            >
              {p.summary}
            </button>
          ))}
        </div>
        {draftSummary.trim().length >= 4 && (
          <button
            type="button"
            disabled={loading}
            className="mt-2 min-h-11 rounded-lg border border-violet-400 px-3 py-2 text-sm text-violet-900"
            onClick={() => saveMoment(draftSummary.trim())}
          >
            この内容で保存
          </button>
        )}
        </>
      )}
      {(captureHints || liveHints) && (
        <CaptureHintBanner
          guestId={guestId}
          allergy={(captureHints ?? liveHints)?.allergy ?? null}
          dietary={(captureHints ?? liveHints)?.dietary ?? null}
          sourceText={draftSummary}
          onNavigate={clearHints}
        />
      )}
      {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
    </div>
  );
}