"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useLiveCaptureHints } from "./use-live-capture-hints";
import type { AllergyRegistrationHint } from "@/lib/allergies/registration-hint";
import type { DietaryRegistrationHint } from "@/lib/dietary/registration-hint";
import { CaptureHintBanner } from "./capture-hint-banner";

type Props = {
  guestId: string;
  relatedReservationId?: string | null;
};

export function TimelineNoteForm({ guestId, relatedReservationId }: Props) {
  const router = useRouter();
  const [body, setBody] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [captureHints, setCaptureHints] = useState<{
    allergy: AllergyRegistrationHint | null;
    dietary: DietaryRegistrationHint | null;
  } | null>(null);
  const { hints: liveHints, clear: clearHints, absorbServerHints } =
    useLiveCaptureHints(guestId, body);

  async function submit() {
    const trimmed = body.trim();
    if (!trimmed) return;
    setLoading(true);
    setError(null);
    setCaptureHints(null);
    const res = await fetch(`/api/guests/${guestId}/timeline`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        body: trimmed,
        relatedReservationId: relatedReservationId ?? undefined,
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
    setBody("");
    router.refresh();
  }

  return (
    <div className="mt-4">
      <label className="block text-sm font-medium text-zinc-700">
        気づきを残す
      </label>
      <textarea
        className="mt-2 w-full rounded-lg border border-zinc-300 p-3 text-sm"
        rows={3}
        maxLength={2000}
        placeholder="短いメモ（接客の気づき、好み、注意点など）"
        value={body}
        onChange={(e) => setBody(e.target.value)}
      />
      {(captureHints || liveHints) && (
        <CaptureHintBanner
          guestId={guestId}
          allergy={(captureHints ?? liveHints)?.allergy ?? null}
          dietary={(captureHints ?? liveHints)?.dietary ?? null}
          sourceText={body}
          onNavigate={clearHints}
        />
      )}
      <button
        type="button"
        disabled={loading || !body.trim()}
        onClick={submit}
        className="mt-2 rounded-lg bg-zinc-900 px-4 py-2 text-sm text-white disabled:opacity-40"
      >
        {loading ? "保存中…" : "記録タイムラインに追記"}
      </button>
      {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
    </div>
  );
}