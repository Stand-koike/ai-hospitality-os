"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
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
  const pending = row.handoffs.filter(
    (n) => n.priority === "action_required" && !n.acknowledgedAt,
  );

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
            要対応 {row.unackedActionCount}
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
                対応した
              </button>
            </li>
          ))}
        </ul>
      )}
      <Link
        href={`/guests/${row.guestId}`}
        className="mt-2 inline-block text-xs text-blue-700 underline"
      >
        お客様情報で申し送り
      </Link>
    </li>
  );
}