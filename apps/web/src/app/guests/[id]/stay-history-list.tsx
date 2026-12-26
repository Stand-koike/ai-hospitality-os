import Link from "next/link";
import type { StayHistoryRow } from "@/lib/guests/stay-history";
import { withReturnPath } from "@/lib/return-path";

export function StayHistoryList({
  guestId,
  rows,
  returnTo,
}: {
  guestId: string;
  rows: StayHistoryRow[];
  /** 滞在の記録から戻る先（このお客様画面自身） */
  returnTo?: string | null;
}) {
  if (rows.length === 0) {
    return (
      <p className="mt-3 text-sm text-zinc-500">紐付け済みの滞在がありません。</p>
    );
  }
  return (
    <ul className="mt-3 divide-y divide-zinc-100">
      {rows.map((row) => (
        <li key={row.reservationId} className="py-3">
          <Link
            href={withReturnPath(
              `/guests/${guestId}/stays/${row.reservationId}`,
              returnTo ?? null,
            )}
            className="text-base font-medium text-sky-900 underline decoration-sky-300 underline-offset-2"
          >
            {row.checkInDate}
            <span className="font-normal text-zinc-500">
              {" "}
              – {row.checkOutDate}
            </span>
          </Link>
          {row.isCurrent && (
            <span className="ml-2 rounded bg-sky-800 px-1.5 py-0.5 text-[10px] font-semibold text-white">
              今回
            </span>
          )}
          {row.purpose && (
            <p className="mt-1 text-sm text-zinc-800">目的: {row.purpose}</p>
          )}
          <p className="mt-0.5 text-xs text-zinc-500">
            {row.roomLabel ? `${row.roomLabel} · ` : ""}
            この滞在の記録 {row.recordCount} 件
          </p>
        </li>
      ))}
    </ul>
  );
}
