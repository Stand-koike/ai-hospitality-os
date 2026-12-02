"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { UnreadFeedItem } from "@/lib/handoff/unread-feed";
import type { ShiftEndSummary } from "@/lib/handoff/shift-summary";
import { formatFacilityDateTime } from "@/lib/time/format-facility";

type Props = {
  staffName: string;
  since: string;
  items: UnreadFeedItem[];
  initialSummary?: ShiftEndSummary | null;
};

export function ShiftControls({
  staffName,
  since,
  items,
  initialSummary,
}: Props) {
  const router = useRouter();
  const [summary, setSummary] = useState<ShiftEndSummary | null>(
    initialSummary ?? null,
  );
  const [busy, setBusy] = useState(false);

  async function post(path: string) {
    setBusy(true);
    await fetch(path, { method: "POST" });
    setBusy(false);
    router.refresh();
  }

  async function endShift() {
    setBusy(true);
    const res = await fetch("/api/staff/shift/end", { method: "POST" });
    setBusy(false);
    if (!res.ok) return;
    const data = (await res.json()) as { summary: ShiftEndSummary };
    setSummary(data.summary);
    router.refresh();
  }

  return (
    <div className="flex flex-col gap-6">
      <section className="rounded-xl border border-zinc-200 bg-white p-4 text-sm">
        <h2 className="font-medium">シフト操作</h2>
        <p className="mt-1 text-xs text-zinc-500">
          ログイン名: <strong>{staffName}</strong> · 未読の起点:{" "}
          {formatFacilityDateTime(since)}
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            disabled={busy}
            className="rounded bg-emerald-800 px-3 py-1.5 text-xs text-white"
            onClick={() => post("/api/staff/shift/start")}
          >
            シフト開始
          </button>
          <button
            type="button"
            disabled={busy}
            className="rounded bg-zinc-700 px-3 py-1.5 text-xs text-white"
            onClick={() => post("/api/staff/shift/read")}
          >
            未読を既読にする
          </button>
          <button
            type="button"
            disabled={busy}
            className="rounded border border-zinc-400 px-3 py-1.5 text-xs"
            onClick={endShift}
          >
            シフト終了（サマリー）
          </button>
        </div>
      </section>

      <section className="rounded-xl border border-violet-200 bg-violet-50/40">
        <h2 className="border-b border-violet-100 px-4 py-3 font-medium text-violet-950">
          前回シフト以降の未読（{items.length}）
        </h2>
        {items.length === 0 ? (
          <p className="px-4 py-6 text-sm text-zinc-600">
            他担当の新しい申し送り・Moment はありません。
          </p>
        ) : (
          <ul className="divide-y divide-violet-100">
            {items.map((item) => (
              <li key={`${item.kind}-${item.id}`} className="px-4 py-3 text-sm">
                <div className="flex flex-wrap gap-2 text-xs">
                  <span
                    className={
                      item.kind === "handoff" &&
                      item.priority === "action_required" &&
                      !item.acknowledgedAt
                        ? "rounded bg-red-100 px-1.5 text-red-900"
                        : "rounded bg-zinc-100 px-1.5"
                    }
                  >
                    {item.kind === "handoff"
                      ? item.priority === "action_required"
                        ? "要対応"
                        : "参考"
                      : "Moment"}
                  </span>
                  <Link
                    href={`/guests/${item.guestId}`}
                    className="font-medium text-blue-800 underline"
                  >
                    {item.guestName}
                  </Link>
                </div>
                <p className="mt-1 text-zinc-800">
                  {item.kind === "handoff" ? item.body : item.summary}
                </p>
                <p className="mt-1 text-xs text-zinc-500">
                  {formatFacilityDateTime(item.recordedAt)} · {item.createdBy}
                </p>
                {item.kind === "handoff" &&
                  item.priority === "action_required" &&
                  !item.acknowledgedAt && (
                    <button
                      type="button"
                      className="mt-2 rounded bg-emerald-700 px-2 py-1 text-xs text-white"
                      onClick={async () => {
                        await fetch(
                          `/api/guests/${item.guestId}/handoff/${item.id}/ack`,
                          { method: "POST" },
                        );
                        router.refresh();
                      }}
                    >
                      確認しました
                    </button>
                  )}
              </li>
            ))}
          </ul>
        )}
      </section>

      {summary && (
        <section className="rounded-xl border border-zinc-300 bg-zinc-50 p-4 text-sm">
          <h2 className="font-medium">今シフトの記録</h2>
          <p className="mt-1 text-xs text-zinc-500">
            開始: {formatFacilityDateTime(summary.shiftStartedAt)}
          </p>
          <p className="mt-2">
            申し送り {summary.recordedHandoffs.length} 件 · Moment{" "}
            {summary.recordedMoments.length} 件
          </p>
          {summary.stillUnackedActionRequired.length > 0 && (
            <div className="mt-3 rounded border border-amber-200 bg-amber-50 p-3">
              <p className="font-medium text-amber-950">
                館内で未確認の要対応:{" "}
                {summary.stillUnackedActionRequired.length} 件
              </p>
              <ul className="mt-2 list-disc pl-5 text-xs">
                {summary.stillUnackedActionRequired.slice(0, 5).map((n) => (
                  <li key={n.id}>
                    <Link
                      href={`/guests/${n.guestId}`}
                      className="underline"
                    >
                      Guest
                    </Link>
                    : {n.body.slice(0, 60)}
                  </li>
                ))}
              </ul>
              <Link href="/in-house" className="mt-2 inline-block text-xs underline">
                館内一覧で確認
              </Link>
            </div>
          )}
        </section>
      )}
    </div>
  );
}