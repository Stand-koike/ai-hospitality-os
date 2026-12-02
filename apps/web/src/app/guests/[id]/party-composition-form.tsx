"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

type Initial = {
  adultsCount: number;
  childrenCount: number;
  relationshipLabel: string | null;
  memberNames: string | null;
} | null;

export function PartyCompositionForm({
  reservationId,
  initial,
}: {
  reservationId: string;
  initial: Initial;
}) {
  const router = useRouter();
  const [adults, setAdults] = useState(initial?.adultsCount ?? 2);
  const [children, setChildren] = useState(initial?.childrenCount ?? 0);
  const [relationship, setRelationship] = useState(
    initial?.relationshipLabel ?? "",
  );
  const [names, setNames] = useState(initial?.memberNames ?? "");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(!!initial);

  async function save() {
    setLoading(true);
    setError(null);
    const res = await fetch(`/api/reservations/${reservationId}/party`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        adultsCount: adults,
        childrenCount: children,
        relationshipLabel: relationship.trim() || null,
        memberNames: names.trim() || null,
      }),
    });
    const data = await res.json();
    setLoading(false);
    if (!res.ok) {
      setError(data.error ?? "保存に失敗しました");
      return;
    }
    setSaved(true);
    router.refresh();
  }

  return (
    <div className="mt-4 rounded-lg border border-zinc-200 bg-zinc-50 p-3">
      <h3 className="text-sm font-medium text-zinc-800">今回の同行構成</h3>
      <p className="mt-1 text-xs text-zinc-500">
        チェックイン時に記録（大人・子ども・関係・お名前が分かれば）
      </p>
      <div className="mt-2 flex flex-wrap gap-3 text-sm">
        <label>
          大人
          <input
            type="number"
            min={0}
            className="ml-1 w-14 rounded border px-1"
            value={adults}
            onChange={(e) => setAdults(Number(e.target.value))}
          />
        </label>
        <label>
          子ども
          <input
            type="number"
            min={0}
            className="ml-1 w-14 rounded border px-1"
            value={children}
            onChange={(e) => setChildren(Number(e.target.value))}
          />
        </label>
      </div>
      <input
        className="mt-2 w-full rounded border border-zinc-300 px-2 py-1 text-sm"
        placeholder="関係（例: 夫婦・親子）"
        value={relationship}
        onChange={(e) => setRelationship(e.target.value)}
      />
      <input
        className="mt-2 w-full rounded border border-zinc-300 px-2 py-1 text-sm"
        placeholder="お名前（任意）"
        value={names}
        onChange={(e) => setNames(e.target.value)}
      />
      <button
        type="button"
        disabled={loading}
        onClick={save}
        className="mt-2 rounded bg-zinc-800 px-3 py-1.5 text-xs text-white disabled:opacity-50"
      >
        {loading ? "保存中…" : saved ? "同行を更新" : "同行を保存"}
      </button>
      {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
    </div>
  );
}