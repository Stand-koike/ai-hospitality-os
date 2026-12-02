"use client";

import { useRouter } from "next/navigation";
import type { PrepChecklistView } from "@/lib/profiling/prep-checklist";
import { formatFacilityDateTime } from "@/lib/time/format-facility";

type Props = {
  guestId: string;
  reservationId: string;
  items: PrepChecklistView[];
};

export function PrepChecklistPanel({ guestId, reservationId, items }: Props) {
  const router = useRouter();
  if (items.length === 0) return null;

  async function toggle(itemId: string, checked: boolean) {
    await fetch(
      `/api/guests/${guestId}/prep-checklist/${itemId}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ checked, reservationId }),
      },
    );
    router.refresh();
  }

  return (
    <div className="mt-4 rounded-lg border border-emerald-300 bg-white/80 p-3">
      <h3 className="text-sm font-medium text-emerald-950">先回り準備チェック</h3>
      <p className="mt-1 text-xs text-zinc-600">
        各項目は記録（Moment）に根拠があります。準備が終わったらチェック。
      </p>
      <ul className="mt-3 space-y-2">
        {items.map((item) => (
          <li key={item.id} className="text-sm">
            <label className="flex gap-2">
              <input
                type="checkbox"
                checked={!!item.checkedAt}
                onChange={(e) => toggle(item.id, e.target.checked)}
                className="mt-1"
              />
              <span>
                {item.label}
                <span className="mt-0.5 block text-xs text-zinc-500">
                  根拠: {item.sourceExcerpt}
                  {item.checkedAt && item.checkedBy && (
                    <>
                      {" "}
                      · 確認 {formatFacilityDateTime(item.checkedAt)} /{" "}
                      {item.checkedBy}
                    </>
                  )}
                </span>
              </span>
            </label>
          </li>
        ))}
      </ul>
    </div>
  );
}