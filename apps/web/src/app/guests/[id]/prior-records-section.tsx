import { buildPriorGuestRecords } from "@/lib/guests/prior-records";
import { formatFacilityDate } from "@/lib/time/format-facility";

type Props = { guestId: string };

export function PriorRecordsSection({ guestId }: Props) {
  const records = buildPriorGuestRecords(guestId);

  return (
    <section className="mt-4 rounded-lg border border-zinc-200 bg-white p-4">
      <h2 className="font-medium text-zinc-900">前回までの記録</h2>
      <p className="mt-1 text-xs text-zinc-500">{records.phaseLabel}</p>
      <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-zinc-800">
        {records.text}
      </p>
      {records.citations.length > 0 && (
        <ul className="mt-4 space-y-2 border-l border-zinc-200 pl-3 text-xs text-zinc-600">
          {records.citations.map((c, i) => (
            <li key={`${c.recordedAt}-${i}`}>
              <span className="text-zinc-800">{c.categoryLabel}</span>{" "}
              {formatFacilityDate(c.recordedAt)} — {c.excerpt}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}