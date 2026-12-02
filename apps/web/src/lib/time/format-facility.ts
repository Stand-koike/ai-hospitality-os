const FACILITY_TZ = process.env.FACILITY_TIMEZONE ?? "Asia/Tokyo";

/** Format an ISO datetime for staff UI (facility timezone). */
export function formatFacilityDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) {
    return iso.slice(0, 16).replace("T", " ");
  }
  return new Intl.DateTimeFormat("ja-JP", {
    timeZone: FACILITY_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  })
    .format(d)
    .replace(/\//g, "-");
}

export function formatFacilityDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.slice(0, 10);
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: FACILITY_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(d);
}