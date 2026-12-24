import Link from "next/link";
import type { InHouseGuestRow, InHouseSection } from "@/lib/in-house/types";
import { sectionTitle } from "@/lib/in-house/types";

type Props = {
  rows: InHouseGuestRow[];
};

export function InHouseTable({ rows }: Props) {
  const sections: InHouseSection[] = [
    "in_house",
    "arriving_today",
    "departing_today",
  ];

  return (
    <div className="flex flex-col gap-8">
      {sections.map((section) => {
        const sectionRows = rows.filter((r) => r.section === section);
        if (sectionRows.length === 0) return null;
        return (
          <section
            key={section}
            className="rounded-lg border border-zinc-200 bg-white"
          >
            <h2 className="border-b border-zinc-100 px-4 py-3 font-medium">
              {sectionTitle(section)}（{sectionRows.length}）
            </h2>
            <ul className="divide-y divide-zinc-100">
              {sectionRows.map((row) => (
                <InHouseRow key={row.reservationId} row={row} />
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

function InHouseRow({ row }: { row: InHouseGuestRow }) {
  return (
    <li className="px-4 py-4 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        <Link
          href={`/guests/${row.guestId}`}
          className="font-medium text-blue-800 underline"
        >
          {row.displayName}
        </Link>
        {row.isRepeatGuest && (
          <span className="rounded bg-sky-800 px-2 py-0.5 text-xs font-semibold text-white">
            リピーター
          </span>
        )}
        {row.roomLabel && (
          <span className="text-xs text-zinc-600">{row.roomLabel}</span>
        )}
        {row.hasSafetyFlag && (
          <span className="rounded border border-red-200 px-1.5 py-0.5 text-xs text-red-900">
            食事の配慮あり
          </span>
        )}
      </div>
      <p className="mt-1 text-xs text-zinc-500">
        {row.checkInDate} – {row.checkOutDate}
      </p>
      {row.safetyLines.length > 0 && (
        <ul className="mt-1 space-y-0.5 text-xs text-red-900">
          {row.safetyLines.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      )}
      <span className="mt-2 flex flex-wrap gap-3 text-xs">
        <Link
          href={`/guests/${row.guestId}`}
          className="font-medium text-blue-800 underline"
        >
          見る
        </Link>
        <Link
          href={`/guests/${row.guestId}/record?reservationId=${row.reservationId}`}
          className="text-zinc-700 underline"
        >
          記録する
        </Link>
      </span>
    </li>
  );
}