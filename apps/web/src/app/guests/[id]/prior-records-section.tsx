import { buildPriorGuestRecords } from "@/lib/guests/prior-records";
import { formatFacilityDate } from "@/lib/time/format-facility";

type Props = { guestId: string };

export function PriorRecordsSection({ guestId }: Props) {
  const records = buildPriorGuestRecords(guestId);
  const hasRecords = records.citations.length > 0;

  return (
    <section className="mt-4 rounded-lg border border-zinc-200 bg-white p-4">
      <h2 className="font-medium text-zinc-900">前回までの記録</h2>
      <p className="mt-1 text-xs text-zinc-500">{records.phaseLabel}</p>
      {records.avoidLine && (
        <p className="mt-3 text-sm font-medium text-red-950">{records.avoidLine}</p>
      )}
      {records.lastNoteLine && (
        <p className="mt-2 text-sm text-zinc-800">{records.lastNoteLine}</p>
      )}
      {!hasRecords && !records.avoidLine && !records.lastNoteLine && (
        <p className="mt-3 text-sm text-zinc-500">記録: まだありません</p>
      )}
      {hasRecords && (
        <ul className="mt-3 space-y-2 text-sm text-zinc-800">
          {records.citations.map((c, i) => (
            <li key={`${c.recordedAt}-${i}`}>
              <span className="text-zinc-600">{c.categoryLabel}</span>{" "}
              <span>{c.excerpt}</span>
              <span className="ml-1 text-xs text-zinc-500">
                （{formatFacilityDate(c.recordedAt)}）
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}