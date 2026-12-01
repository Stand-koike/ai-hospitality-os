import { getFacilityToday } from "@/lib/brief/timezone";

const ISO_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

function facilityNowParts(): { year: number; month: number; day: number } {
  const today = getFacilityToday();
  const [y, m, d] = today.split("-").map(Number);
  return { year: y, month: m, day: d };
}

function toIso(y: number, m: number, d: number): string | null {
  if (m < 1 || m > 12 || d < 1 || d > 31) return null;
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (
    dt.getUTCFullYear() !== y ||
    dt.getUTCMonth() !== m - 1 ||
    dt.getUTCDate() !== d
  ) {
    return null;
  }
  return `${String(y).padStart(4, "0")}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

export function addFacilityDays(fromIso: string, days: number): string {
  const [y, m, d] = fromIso.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

/**
 * Normalize user input to YYYY-MM-DD (facility calendar).
 * Accepts: YYYY-MM-DD, M/D, M/D/YYYY, YYYY/M/D
 */
export function parseFlexibleDate(input: string): string | null {
  const raw = input.trim();
  if (!raw) return null;

  const iso = ISO_RE.exec(raw);
  if (iso) {
    return toIso(Number(iso[1]), Number(iso[2]), Number(iso[3]));
  }

  const slashParts = raw.split("/");
  if (slashParts.length === 3) {
    const a = Number(slashParts[0]);
    const b = Number(slashParts[1]);
    const c = Number(slashParts[2]);
    if (!Number.isNaN(a) && !Number.isNaN(b) && !Number.isNaN(c)) {
      if (c >= 1000) return toIso(c, a, b);
      if (a >= 1000) return toIso(a, b, c);
    }
  }

  const md = raw.match(/^(\d{1,2})-(\d{1,2})$/);
  if (md) {
    const { year } = facilityNowParts();
    return toIso(year, Number(md[1]), Number(md[2]));
  }

  const md2 = raw.match(/^(\d{1,2})\/(\d{1,2})$/);
  if (md2) {
    const { year } = facilityNowParts();
    return toIso(year, Number(md2[1]), Number(md2[2]));
  }

  return null;
}