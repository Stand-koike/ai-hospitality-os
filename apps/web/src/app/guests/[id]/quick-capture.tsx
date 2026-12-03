"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import type { MomentCategoryDef } from "@/lib/moments/categories";
import {
  buildCaptureDraftItems,
  togglePresetKey,
} from "@/lib/moments/capture-draft";

type Props = {
  guestId: string;
  relatedReservationId: string | null;
  categories: MomentCategoryDef[];
  initialCategoryId?: string | null;
  recordedPresetKeys?: string[];
};

export function QuickCapture({
  guestId,
  relatedReservationId,
  categories,
  initialCategoryId,
  recordedPresetKeys = [],
}: Props) {
  const router = useRouter();
  const defaultCategory =
    initialCategoryId ??
    categories.find((c) => c.id === "caution")?.id ??
    categories[0]?.id ??
    null;
  const [categoryId, setCategoryId] = useState<string | null>(defaultCategory);
  const [selectedPresetKeys, setSelectedPresetKeys] = useState<string[]>([]);
  const [draftSummary, setDraftSummary] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedNote, setSavedNote] = useState<string | null>(null);

  const active = categories.find((c) => c.id === categoryId);
  const recorded = useMemo(
    () => new Set(recordedPresetKeys),
    [recordedPresetKeys],
  );
  const draftItems = buildCaptureDraftItems({
    presets: active?.presets ?? [],
    selectedPresetKeys,
    freeText: draftSummary,
  });

  async function saveDraft() {
    if (!categoryId || draftItems.length === 0) return;
    setLoading(true);
    setError(null);
    setSavedNote(null);
    try {
      for (const item of draftItems) {
        const res = await fetch(`/api/guests/${guestId}/moments`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            categoryId,
            summary: item.summary,
            presetKey: item.presetKey,
            relatedReservationId: relatedReservationId ?? undefined,
          }),
        });
        const data = (await res.json()) as { error?: string };
        if (!res.ok) {
          setError(data.error ?? "保存に失敗しました");
          return;
        }
      }
      setDraftSummary("");
      setSelectedPresetKeys([]);
      setSavedNote(
        `${active?.label ?? "記録"}として ${draftItems.length} 件保存しました`,
      );
      router.refresh();
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mt-3">
      <p className="text-sm font-medium text-zinc-800">カテゴリ</p>
      <p className="mt-1 text-xs text-zinc-500">
        選択中のカテゴリは塗りつぶされます。自由記述も同じカテゴリで保存します。
      </p>
      <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="記録カテゴリ">
        {categories.map((c) => {
          const selected = categoryId === c.id;
          const isCaution = c.id === "caution";
          return (
            <button
              key={c.id}
              type="button"
              disabled={loading}
              aria-pressed={selected}
              onClick={() => {
                setCategoryId(c.id);
                setSelectedPresetKeys([]);
                setSavedNote(null);
              }}
              className={`min-h-10 touch-manipulation rounded-md border px-3 py-2 text-left text-sm ${
                selected
                  ? isCaution
                    ? "border-red-800 bg-red-800 text-white"
                    : "border-zinc-900 bg-zinc-900 text-white"
                  : isCaution
                    ? "border-red-300 bg-red-50 text-red-950"
                    : "border-zinc-300 bg-white text-zinc-800"
              }`}
            >
              {selected && (
                <span className="mb-0.5 block text-[10px] font-semibold tracking-wide">
                  選択中
                </span>
              )}
              {c.label}
            </button>
          );
        })}
      </div>
      {active && (
        <>
          {active.id === "caution" && (
            <p className="mt-2 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-950">
              接客で守るべき NG です。保存するとお客様閲覧画面の「配慮・注意」に赤枠で表示されます（料理以外も含みます）。
            </p>
          )}
          {active.presets.length > 0 && (
            <div className="mt-4">
              <p className="text-sm font-medium text-zinc-800">
                {active.label}の項目
              </p>
              <p className="mt-1 text-xs text-zinc-500">
                タップで選択／解除。塗りつぶしが選択中です。保存するまで記録されません。
              </p>
              <div
                className="mt-2 flex flex-wrap gap-2"
                role="group"
                aria-label={`${active.label}の選択項目`}
              >
                {active.presets.map((p) => {
                  const selected = selectedPresetKeys.includes(p.key);
                  const alreadyRecorded = recorded.has(p.key);
                  return (
                    <button
                      key={p.key}
                      type="button"
                      disabled={loading}
                      aria-pressed={selected}
                      onClick={() =>
                        setSelectedPresetKeys((keys) =>
                          togglePresetKey(keys, p.key),
                        )
                      }
                      className={`min-h-10 touch-manipulation rounded-md border px-3 py-2 text-left text-sm ${
                        selected
                          ? "border-zinc-900 bg-zinc-900 text-white"
                          : "border-zinc-300 bg-white text-zinc-800 hover:bg-zinc-50"
                      }`}
                    >
                      {(selected || alreadyRecorded) && (
                        <span className="mb-0.5 block text-[10px] font-semibold tracking-wide">
                          {selected ? "選択中" : "記録済"}
                        </span>
                      )}
                      <span className="block">{p.summary}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
          <form
            className="mt-4"
            onSubmit={(e) => {
              e.preventDefault();
              void saveDraft();
            }}
          >
            <label className="block text-sm font-medium text-zinc-800">
              自由記述（カテゴリ: {active.label}）
            </label>
            <p className="mt-1 text-xs text-zinc-500">
              項目にない内容も、いま選んでいるカテゴリ付きで残せます。
            </p>
            <div className="mt-2 flex gap-2">
              <input
                type="text"
                value={draftSummary}
                onChange={(e) => setDraftSummary(e.target.value)}
                placeholder={`${active.label}の短いメモ`}
                className="min-h-10 flex-1 rounded-md border border-zinc-300 px-3 text-sm"
              />
              <button
                type="submit"
                disabled={loading || draftItems.length === 0}
                className="min-h-10 rounded-md bg-zinc-900 px-4 text-sm text-white disabled:opacity-40"
              >
                保存
              </button>
            </div>
            <p className="mt-1 text-xs text-zinc-500">
              {draftItems.length > 0
                ? `${active.label}として ${draftItems.length} 件を保存します`
                : "項目を選ぶか、自由記述を入力してください"}
            </p>
          </form>
        </>
      )}
      {savedNote && (
        <p className="mt-2 text-sm text-emerald-800" role="status">
          {savedNote}
        </p>
      )}
      {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
    </div>
  );
}
