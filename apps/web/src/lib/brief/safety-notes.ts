/** Keywords that staff should see on Today's Brief without opening Summary. */
export const SAFETY_KEYWORDS = [
  "アレルギー",
  "アナフィラキシー",
  "食物アレルギー",
  "エピペン",
  "エビ",
  "カニ",
  "そば",
  "ピーナッツ",
  "卵",
  "乳",
  "小麦",
  "グルテン",
  "禁煙",
  "妊娠",
  "車椅子",
  "介助",
  "ペット",
] as const;

export function hasSafetyKeyword(notes: string | null | undefined): boolean {
  if (!notes?.trim()) return false;
  const t = notes;
  return SAFETY_KEYWORDS.some((kw) => t.includes(kw));
}

export type NoteHighlightSegment = {
  text: string;
  highlight: boolean;
};

/** Split notes into segments, marking safety keyword matches (substring). */
export function splitNoteHighlights(notes: string): NoteHighlightSegment[] {
  if (!notes) return [];
  const pattern = new RegExp(
    `(${SAFETY_KEYWORDS.map((k) => k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})`,
    "g",
  );
  const parts = notes.split(pattern);
  return parts
    .filter((p) => p.length > 0)
    .map((text) => ({
      text,
      highlight: SAFETY_KEYWORDS.some((kw) => text === kw),
    }));
}