"use client";

import { useState } from "react";
import { formatFacilityDateTime } from "@/lib/time/format-facility";

const ACTION_JA: Record<string, string> = {
  suggested: "候補提示",
  created_new: "新規のお客様として登録",
  confirmed_same: "同一人物として紐付け",
  confirmed_different: "別の方",
  unlinked: "紐付け解除",
  undone: "取り消し",
  reconfirm_required: "再確認が必要",
  deferred: "あとで（保留）",
  prep_checked: "準備チェック済み",
  prep_unchecked: "準備チェック解除",
};

type Row = {
  id: string;
  action: string;
  decidedBy: string;
  decidedAt: string;
};

export function DecisionLogFold({ rows }: { rows: Row[] }) {
  const [open, setOpen] = useState(false);
  if (rows.length === 0) return null;

  return (
    <section className="mt-6 rounded-xl border border-zinc-200 bg-white p-4 text-sm">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between text-left font-medium"
      >
        判断履歴（{rows.length} 件）
        <span className="text-xs text-zinc-500">{open ? "閉じる" : "開く"}</span>
      </button>
      {open && (
        <ul className="mt-3 space-y-2 text-xs text-zinc-700">
          {rows.map((r) => (
            <li key={r.id}>
              {ACTION_JA[r.action] ?? r.action} — {r.decidedBy} ·{" "}
              {formatFacilityDateTime(r.decidedAt)}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}