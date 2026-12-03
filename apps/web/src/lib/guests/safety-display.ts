import { normalizePrepDedupeKey } from "@/lib/profiling/prep-label-rank";
import {
  duplicatePeerSafetyConfirmMeta,
  duplicatePeerSafetyContentLine,
} from "@/lib/resolution/duplicate-guest-hints";
import { migrationHeaderLines, safetyHighlightLines } from "./safety-highlights";
import { dietaryHighlightLines } from "./dietary-highlights";

export function dedupeSafetyHeaderLines(lines: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const line of lines) {
    const key = line.startsWith("別の記録にも【安全】:")
      ? `peer:${line.slice(line.indexOf(":") + 1).trim().slice(0, 96)}`
      : normalizePrepDedupeKey(line);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(line);
  }
  return out;
}

/** ゲストヘッダー・ブリーフ・館内ボード共通の安全行 */
export function buildConsolidatedSafetyLines(
  guestId: string | null | undefined,
): string[] {
  if (!guestId) return [];
  const peerContent = duplicatePeerSafetyContentLine(guestId);
  const peerConfirm = duplicatePeerSafetyConfirmMeta(guestId);
  return dedupeSafetyHeaderLines([
    ...(peerContent ? [peerContent] : []),
    ...(peerConfirm ? [peerConfirm.label] : []),
    ...safetyHighlightLines(guestId),
    ...dietaryHighlightLines(guestId),
    ...migrationHeaderLines(guestId),
  ]);
}