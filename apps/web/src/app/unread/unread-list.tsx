"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import type { UnreadFeedItem } from "@/lib/read/unread-feed";
import { formatFacilityDateTime } from "@/lib/time/format-facility";

type Props = {
  items: UnreadFeedItem[];
};

export function UnreadList({ items }: Props) {
  const router = useRouter();

  async function markOne(kind: string, id: string) {
    await fetch("/api/staff/read", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind, id }),
    });
    router.refresh();
  }

  async function markAll() {
    await fetch("/api/staff/read/all", { method: "POST" });
    router.refresh();
  }

  return (
  <section className="rounded-xl border border-zinc-200 bg-white">
    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-100 px-4 py-3">
      <h2 className="font-medium">未読（{items.length}）</h2>
      {items.length > 0 && (
        <button
          type="button"
          className="rounded bg-zinc-800 px-3 py-1 text-xs text-white"
          onClick={markAll}
        >
          すべて既読
        </button>
      )}
    </div>
    {items.length === 0 ? (
      <p className="px-4 py-6 text-sm text-zinc-600">未読はありません。</p>
    ) : (
      <ul className="divide-y divide-zinc-100">
        {items.map((item) => (
          <li key={`${item.kind}-${item.id}`} className="px-4 py-3 text-sm">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span
                className={
                  item.kind === "handoff" && item.priority === "action_required"
                    ? "rounded bg-red-100 px-1.5 text-red-900"
                    : "rounded bg-zinc-100 px-1.5"
                }
              >
                {item.kind === "handoff"
                  ? item.priority === "action_required"
                    ? "要対応"
                    : "申し送り"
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
            <button
              type="button"
              className="mt-2 text-xs font-medium text-zinc-700 underline"
              onClick={() => markOne(item.kind, item.id)}
            >
              既読にする
            </button>
          </li>
        ))}
      </ul>
    )}
  </section>
  );
}