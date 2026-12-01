import { splitNoteHighlights } from "@/lib/brief/safety-notes";

export function BriefNoteLine({
  notes,
  hasSafetyNote,
}: {
  notes: string;
  hasSafetyNote: boolean;
}) {
  const segments = splitNoteHighlights(notes);

  return (
    <p
      className={`mt-1 text-xs ${
        hasSafetyNote
          ? "rounded bg-red-50 px-2 py-1 text-red-900"
          : "text-zinc-600"
      }`}
    >
      <span className="font-medium text-zinc-500">メモ: </span>
      {segments.map((seg, i) =>
        seg.highlight ? (
          <mark
            key={i}
            className="rounded bg-red-200 px-0.5 font-medium text-red-950"
          >
            {seg.text}
          </mark>
        ) : (
          <span key={i}>{seg.text}</span>
        ),
      )}
    </p>
  );
}