import {
  allergenLabel,
  expandAllergenCodes,
  SEVERITY_LABELS,
} from "@/lib/allergies/catalog";
import type { GuestAllergyRow } from "@/lib/repositories/guest-allergies";
import { normalizePrepDedupeKey } from "@/lib/profiling/prep-label-rank";

function whoSuffix(subjectWho: string | null | undefined): string {
  const w = subjectWho?.trim();
  if (!w) return "本人";
  if (w === "代表者") return "本人";
  if (w === "不明") return "不明";
  return w;
}

export type StructuredSafetyLine = {
  allergyId: string;
  dedupeKey: string;
  headerLine: string;
  prepLabel: string;
  unlinkReview: boolean;
};

function lineCore(label: string, severity: string, who: string): string {
  return `${label}（${SEVERITY_LABELS[severity] ?? severity}・${who}）`;
}

export function structuredLinesFromAllergy(
  row: GuestAllergyRow,
  opts?: { unlinkPrefix?: boolean },
): StructuredSafetyLine[] {
  if (row.deletedAt) return [];
  const who = whoSuffix(row.subjectWho);
  const unlinkPrefix = opts?.unlinkPrefix ?? row.unlinkReview === 1;
  const code = row.allergenCode ?? "other";
  if (code === "other") {
    const ot = row.otherText?.trim();
    const label = ot ? `その他（要確認）：${ot.slice(0, 40)}` : "その他（要確認）";
    const core = lineCore(label, row.severity, who);
    const safety = unlinkPrefix
      ? `要確認（紐付け解除後）${core}`
      : `${core}`;
    return [
      {
        allergyId: row.id,
        dedupeKey: normalizePrepDedupeKey(`struct:${label}:${who}:${row.severity}`),
        headerLine: safety,
        prepLabel: `${safety} — 厨房・客室に必ず伝える`,
        unlinkReview: unlinkPrefix,
      },
    ];
  }
  const expansions = expandAllergenCodes(code);
  const lines: StructuredSafetyLine[] = [];

  for (const part of expansions) {
    const label = part.label;
    const core = lineCore(label, row.severity, who);
    const safety = unlinkPrefix
      ? `要確認（紐付け解除後）【安全】${core}`
      : `【安全】${core}`;
    const prep = unlinkPrefix ? safety : `${safety} — 厨房・客室に必ず伝える`;
  const dedupeKey = normalizePrepDedupeKey(`struct:${label}:${who}:${row.severity}`);
    lines.push({
      allergyId: row.id,
      dedupeKey,
      headerLine: safety,
      prepLabel: prep,
      unlinkReview: unlinkPrefix,
    });
  }
  return lines;
}

export function buildStructuredSafetyHeaderLines(rows: GuestAllergyRow[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const row of rows) {
    if (row.unlinkReview === 1) continue;
    for (const l of structuredLinesFromAllergy(row)) {
      if (seen.has(l.dedupeKey)) continue;
      seen.add(l.dedupeKey);
      out.push(l.headerLine);
    }
  }
  return out;
}

export function buildStructuredPrepLabels(rows: GuestAllergyRow[]): StructuredSafetyLine[] {
  const seen = new Set<string>();
  const out: StructuredSafetyLine[] = [];
  const active = rows.filter((r) => !r.deletedAt && r.unlinkReview === 0);
  const unlink = rows.filter((r) => !r.deletedAt && r.unlinkReview === 1);
  for (const row of [...active, ...unlink]) {
    for (const l of structuredLinesFromAllergy(row)) {
      if (seen.has(l.dedupeKey)) continue;
      seen.add(l.dedupeKey);
      out.push(l);
    }
  }
  return out;
}

export function migrationPrepLabel(summary: string): string {
  return `要確認（記録の文章）: ${summary.trim().slice(0, 96)}`;
}