"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { withReturnPath } from "@/lib/return-path";

export type ReservationViewRow = {
  id: string;
  displayName: string;
  guestId: string | null;
  unresolved: boolean;
  checkInDate: string;
  checkOutDate: string;
  roomLabel: string | null;
  purpose: string | null;
};

function hrefFor(row: ReservationViewRow): string {
  return row.guestId ? `/guests/${row.guestId}` : `/resolution/${row.id}`;
}

function nights(row: ReservationViewRow): number {
  const start = Date.parse(`${row.checkInDate}T00:00:00Z`);
  const end = Date.parse(`${row.checkOutDate}T00:00:00Z`);
  if (Number.isNaN(start) || Number.isNaN(end)) return 0;
  return Math.max(0, Math.round((end - start) / 86_400_000));
}

function monthKeyOf(date: string): string {
  return date.slice(0, 7);
}

function shiftMonth(monthKey: string, delta: number): string {
  const [y, m] = monthKey.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + delta, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

function daysInMonth(monthKey: string): number {
  const [y, m] = monthKey.split("-").map(Number);
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

function firstWeekday(monthKey: string): number {
  const [y, m] = monthKey.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, 1)).getUTCDay();
}

const WEEKDAYS = ["日", "月", "火", "水", "木", "金", "土"];

export function ReservationView({
  rows,
  today,
  returnTo,
}: {
  rows: ReservationViewRow[];
  today: string;
  /** お客様画面・確認画面から戻る先（トップの現在地） */
  returnTo?: string | null;
}) {
  const [view, setView] = useState<"calendar" | "list">("calendar");
  const [month, setMonth] = useState(monthKeyOf(today));

  const byCheckIn = useMemo(() => {
    const map = new Map<string, ReservationViewRow[]>();
    for (const row of rows) {
      const list = map.get(row.checkInDate) ?? [];
      list.push(row);
      map.set(row.checkInDate, list);
    }
    return map;
  }, [rows]);

  const sorted = useMemo(
    () =>
      [...rows].sort(
        (a, b) =>
          a.checkInDate.localeCompare(b.checkInDate) ||
          a.displayName.localeCompare(b.displayName, "ja"),
      ),
    [rows],
  );

  const cells: (string | null)[] = [];
  const lead = firstWeekday(month);
  for (let i = 0; i < lead; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth(month); d++) {
    cells.push(`${month}-${String(d).padStart(2, "0")}`);
  }

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="予約の表示">
        <button
          type="button"
          role="tab"
          aria-selected={view === "calendar"}
          onClick={() => setView("calendar")}
          className={`rounded-full border px-3 py-1.5 text-sm ${
            view === "calendar"
              ? "border-zinc-900 bg-zinc-900 font-semibold text-white"
              : "border-zinc-300 bg-white text-zinc-700"
          }`}
        >
          カレンダー表示
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={view === "list"}
          onClick={() => setView("list")}
          className={`rounded-full border px-3 py-1.5 text-sm ${
            view === "list"
              ? "border-zinc-900 bg-zinc-900 font-semibold text-white"
              : "border-zinc-300 bg-white text-zinc-700"
          }`}
        >
          リスト表示
        </button>
      </div>

      {view === "calendar" ? (
        <div className="mt-4">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setMonth((m) => shiftMonth(m, -1))}
              className="rounded-md border border-zinc-300 bg-white px-3 py-1.5 text-sm text-zinc-700"
            >
              前月
            </button>
            <p className="min-w-28 text-center text-sm font-semibold">
              {month.replace("-", "年")}月
            </p>
            <button
              type="button"
              onClick={() => setMonth((m) => shiftMonth(m, 1))}
              className="rounded-md border border-zinc-300 bg-white px-3 py-1.5 text-sm text-zinc-700"
            >
              翌月
            </button>
            <button
              type="button"
              onClick={() => setMonth(monthKeyOf(today))}
              className="rounded-md border border-zinc-300 bg-white px-3 py-1.5 text-sm text-zinc-700"
            >
              今月
            </button>
          </div>
          <div className="mt-3 grid grid-cols-7 gap-px overflow-hidden rounded-xl border border-zinc-200 bg-zinc-200 text-xs">
            {WEEKDAYS.map((w) => (
              <div key={w} className="bg-zinc-50 px-1 py-1 text-center font-medium text-zinc-500">
                {w}
              </div>
            ))}
            {cells.map((date, i) =>
              date === null ? (
                <div key={`empty-${i}`} className="min-h-16 bg-zinc-50" />
              ) : (
                <div
                  key={date}
                  className={`min-h-16 px-1 py-1 ${
                    date === today ? "bg-sky-50" : "bg-white"
                  }`}
                >
                  <p className={`font-medium ${date === today ? "font-semibold text-sky-900" : "text-zinc-500"}`}>
                    {Number(date.slice(8, 10))}
                    {date === today && (
                      <span className="hidden sm:inline">（今日）</span>
                    )}
                  </p>
                  <ul className="mt-0.5 space-y-0.5">
                    {(byCheckIn.get(date) ?? []).map((row) => (
                      <li key={row.id}>
                        <Link
                          href={withReturnPath(hrefFor(row), returnTo ?? null)}
                          className="block truncate rounded bg-sky-100 px-1 py-0.5 text-[11px] font-medium text-sky-950 hover:underline"
                          title={`${row.displayName}（${row.checkInDate} – ${row.checkOutDate}）`}
                        >
                          {row.displayName}
                          {nights(row) > 0 ? ` ${nights(row)}泊` : ""}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              ),
            )}
          </div>
          <p className="mt-2 text-xs text-zinc-500">
            到着日に名前が出ます。押すとお客様の画面（紐付け待ちは同一人物の確認）へ進みます。
          </p>
        </div>
      ) : sorted.length === 0 ? (
        <p className="mt-4 text-sm text-zinc-500">予約はまだありません。</p>
      ) : (
        <ul className="mt-4 divide-y divide-zinc-100 rounded-xl border border-zinc-200 bg-white">
          {sorted.map((row) => (
            <li key={row.id} className="px-4 py-3 text-sm">
              <Link
                href={withReturnPath(hrefFor(row), returnTo ?? null)}
                className="font-medium text-blue-800 hover:underline"
              >
                {row.displayName}
              </Link>
              {row.unresolved && (
                <span className="ml-2 rounded bg-amber-100 px-1.5 py-0.5 text-xs text-amber-900">
                  紐付け待ち
                </span>
              )}
              <p className="mt-1 text-xs text-zinc-500">
                {row.checkInDate} – {row.checkOutDate}
                {nights(row) > 0 ? ` · ${nights(row)}泊` : ""}
                {row.roomLabel ? ` · ${row.roomLabel}` : ""}
              </p>
              {row.purpose && (
                <p className="mt-1 text-sm font-medium text-zinc-900">
                  目的: {row.purpose}
                </p>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
