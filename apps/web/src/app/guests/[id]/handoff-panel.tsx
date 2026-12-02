"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { HandoffPriority } from "@/db/schema";
import { formatFacilityDateTime } from "@/lib/time/format-facility";

export type HandoffNoteView = {
  id: string;
  body: string;
  priority: HandoffPriority;
  createdBy: string;
  recordedAt: string;
  acknowledgedAt: string | null;
  acknowledgedBy: string | null;
};

type Props = {
  guestId: string;
  reservationId: string | null;
  initialNotes: HandoffNoteView[];
};

export function HandoffPanel({
  guestId,
  reservationId,
  initialNotes,
}: Props) {
  const router = useRouter();
  const [notes, setNotes] = useState(initialNotes);
  const [body, setBody] = useState("");
  const [priority, setPriority] = useState<HandoffPriority>("action_required");
  const [loading, setLoading] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!body.trim()) return;
    setLoading(true);
    const res = await fetch(`/api/guests/${guestId}/handoff`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        body,
        priority,
        reservationId: reservationId ?? undefined,
      }),
    });
    setLoading(false);
    if (!res.ok) return;
    const data = (await res.json()) as { note: HandoffNoteView };
    setNotes([data.note, ...notes]);
    setBody("");
    router.refresh();
  }

  async function ack(noteId: string) {
    const res = await fetch(`/api/guests/${guestId}/handoff/${noteId}/ack`, {
      method: "POST",
    });
    if (!res.ok) return;
    const data = (await res.json()) as { note: HandoffNoteView };
    setNotes(notes.map((n) => (n.id === noteId ? data.note : n)));
    router.refresh();
  }

  const pending = notes.filter(
    (n) => n.priority === "action_required" && !n.acknowledgedAt,
  );

  return (
    <section className="mt-4 rounded-xl border border-amber-200 bg-amber-50/40 p-4">
      <h2 className="font-medium text-amber-950">シフト申し送り</h2>
      <p className="mt-1 text-xs text-amber-900/80">
        次の担当が PMS メモだけでなく、ここで「要対応」と記録者を確認できます。
      </p>
      {pending.length > 0 && (
        <p className="mt-2 text-sm font-medium text-red-800">
          未確認の要対応: {pending.length} 件
        </p>
      )}
      <ul className="mt-3 space-y-3">
        {notes.length === 0 && (
          <li className="text-sm text-zinc-600">申し送りはまだありません。</li>
        )}
        {notes.map((n) => (
          <li
            key={n.id}
            className={`rounded-lg border px-3 py-2 text-sm ${
              n.priority === "action_required" && !n.acknowledgedAt
                ? "border-red-300 bg-white"
                : "border-zinc-200 bg-white"
            }`}
          >
            <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-500">
              <span
                className={
                  n.priority === "action_required"
                    ? "font-medium text-red-700"
                    : "text-zinc-600"
                }
              >
                {n.priority === "action_required" ? "要対応" : "参考"}
              </span>
              <span>
                {formatFacilityDateTime(n.recordedAt)} · {n.createdBy}
              </span>
            </div>
            <p className="mt-1 whitespace-pre-wrap text-zinc-900">{n.body}</p>
            {n.acknowledgedAt ? (
              <p className="mt-2 text-xs text-emerald-800">
                読んだ · 対応した（{n.acknowledgedBy} ·{" "}
                {formatFacilityDateTime(n.acknowledgedAt)}）
              </p>
            ) : n.priority === "action_required" ? (
              <button
                type="button"
                onClick={() => ack(n.id)}
                className="mt-2 min-h-10 rounded-lg bg-zinc-900 px-3 py-1.5 text-xs font-medium text-white touch-manipulation"
              >
                対応した
              </button>
            ) : null}
          </li>
        ))}
      </ul>
      <form onSubmit={submit} className="mt-4 space-y-2 border-t border-amber-200/60 pt-3">
        <label className="block text-sm text-zinc-700">
          申し送り内容
          <textarea
            className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
            rows={3}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="例: 夕食で甲殻類アレルギー。キッチンへ伝達済みだが、朝食ビュッフェの再起確認を"
          />
        </label>
        <div className="flex flex-wrap gap-2 text-sm">
          <button
            type="button"
            onClick={() => setPriority("action_required")}
            className={`rounded-lg px-3 py-1.5 ${
              priority === "action_required"
                ? "bg-red-800 text-white"
                : "border border-zinc-300"
            }`}
          >
            要対応
          </button>
          <button
            type="button"
            onClick={() => setPriority("info")}
            className={`rounded-lg px-3 py-1.5 ${
              priority === "info"
                ? "bg-zinc-800 text-white"
                : "border border-zinc-300"
            }`}
          >
            参考
          </button>
          <button
            type="submit"
            disabled={loading || !body.trim()}
            className="ml-auto rounded-lg bg-zinc-900 px-4 py-1.5 text-white disabled:opacity-40"
          >
            申し送りを残す
          </button>
        </div>
      </form>
    </section>
  );
}