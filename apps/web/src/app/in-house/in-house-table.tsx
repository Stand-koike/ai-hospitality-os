"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { HandoffPriority } from "@/db/schema";
import type { InHouseGuestRow, InHouseSection } from "@/lib/in-house/types";
import { sectionTitle } from "@/lib/in-house/types";
import { formatFacilityDateTime } from "@/lib/time/format-facility";

type Props = {
  rows: InHouseGuestRow[];
};

export function InHouseTable({ rows }: Props) {
  const router = useRouter();
  const sections: InHouseSection[] = [
    "in_house",
    "arriving_today",
    "departing_today",
  ];

  async function ack(guestId: string, noteId: string) {
    await fetch(`/api/guests/${guestId}/handoff/${noteId}/ack`, {
      method: "POST",
    });
    router.refresh();
  }

  return (
    <div className="flex flex-col gap-8">
      {sections.map((section) => {
        const sectionRows = rows.filter((r) => r.section === section);
        if (sectionRows.length === 0) return null;
        return (
          <section
            key={section}
            className="rounded-xl border border-zinc-200 bg-white"
          >
            <h2 className="border-b border-zinc-100 px-4 py-3 font-medium">
              {sectionTitle(section)}（{sectionRows.length}）
            </h2>
            <ul className="divide-y divide-zinc-100">
              {sectionRows.map((row) => (
                <InHouseRow key={row.reservationId} row={row} onAck={ack} />
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

function InHouseRow({
  row,
  onAck,
}: {
  row: InHouseGuestRow;
  onAck: (guestId: string, noteId: string) => void;
}) {
  const router = useRouter();
  const [body, setBody] = useState("");
  const [priority, setPriority] = useState<HandoffPriority>("action_required");
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);

  const pending = row.handoffs.filter(
    (n) => n.priority === "action_required" && !n.acknowledgedAt,
  );

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!body.trim()) return;
    setLoading(true);
    const res = await fetch(`/api/guests/${row.guestId}/handoff`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        body,
        priority,
        reservationId: row.reservationId,
      }),
    });
    setLoading(false);
    if (!res.ok) return;
    setBody("");
    setOpen(false);
    router.refresh();
  }

  return (
    <li className="px-4 py-4 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        <Link
          href={`/guests/${row.guestId}`}
          className="font-medium text-blue-800 underline"
        >
          {row.displayName}
        </Link>
        {row.roomLabel && (
          <span className="text-xs text-zinc-600">{row.roomLabel}</span>
        )}
        {row.hasSafetyFlag && (
          <span className="rounded bg-red-100 px-1.5 py-0.5 text-xs text-red-900">
            注意（アレルギー等）
          </span>
        )}
        {row.unackedActionCount > 0 && (
          <span className="rounded bg-amber-100 px-1.5 py-0.5 text-xs text-amber-950">
            要対応 未確認 {row.unackedActionCount}
          </span>
        )}
        {row.openInfoCount > 0 && (
          <span className="rounded bg-sky-100 px-1.5 py-0.5 text-xs text-sky-950">
            参考 未確認 {row.openInfoCount}
          </span>
        )}
      </div>
      <p className="mt-1 text-xs text-zinc-500">
        {row.checkInDate} – {row.checkOutDate}
        {row.safetyHint ? ` · ${row.safetyHint}` : ""}
      </p>
      {pending.length > 0 && (
        <ul className="mt-2 space-y-2 rounded-lg border border-amber-100 bg-amber-50/60 p-2">
          {pending.map((n) => (
            <li key={n.id} className="text-sm">
              <p className="text-zinc-800">{n.body}</p>
              <p className="text-xs text-zinc-500">
                {formatFacilityDateTime(n.recordedAt)} · {n.createdBy}
              </p>
              <button
                type="button"
                className="mt-1 rounded bg-emerald-700 px-2 py-1 text-xs text-white"
                onClick={() => onAck(row.guestId, n.id)}
              >
                確認しました
              </button>
            </li>
          ))}
        </ul>
      )}
      <HandoffInlineForm
        open={open}
        setOpen={setOpen}
        body={body}
        setBody={setBody}
        priority={priority}
        setPriority={setPriority}
        loading={loading}
        onSubmit={submit}
      />
    </li>
  );
}

function HandoffInlineForm(props: {
  open: boolean;
  setOpen: (v: boolean) => void;
  body: string;
  setBody: (v: string) => void;
  priority: HandoffPriority;
  setPriority: (v: HandoffPriority) => void;
  loading: boolean;
  onSubmit: (e: React.FormEvent) => void;
}) {
  const {
    open,
    setOpen,
    body,
    setBody,
    priority,
    setPriority,
    loading,
    onSubmit,
  } = props;
  return (
    <div className="mt-2">
      <button
        type="button"
        className="text-xs font-medium text-violet-800 underline"
        onClick={() => setOpen(!open)}
      >
        {open ? "申し送り入力を閉じる" : "＋ 申し送りを追加"}
      </button>
      {open && (
        <form onSubmit={onSubmit} className="mt-2 space-y-2">
          <textarea
            className="w-full rounded border border-zinc-300 p-2 text-sm"
            rows={2}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="次の担当へ"
          />
          <div className="flex flex-wrap gap-2 text-xs">
            <label className="flex items-center gap-1">
              <input
                type="radio"
                checked={priority === "action_required"}
                onChange={() => setPriority("action_required")}
              />
              要対応
            </label>
            <label className="flex items-center gap-1">
              <input
                type="radio"
                checked={priority === "info"}
                onChange={() => setPriority("info")}
              />
              参考
            </label>
            <button
              type="submit"
              disabled={loading}
              className="rounded bg-zinc-800 px-3 py-1 text-white"
            >
              記録
            </button>
          </div>
        </form>
      )}
    </div>
  );
}