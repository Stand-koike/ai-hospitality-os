import type { ImportSource } from "@/db/schema";
import { assertCanonicalHeaders, parseCsv, rowToCanonical } from "./parse-csv";
import { importCanonicalRows, type ImportResult } from "./run-import";
import {
  loadImportCsvProfileFromEnv,
  resolveCsvColumnMap,
  rowsToCanonical,
} from "./csv-column-map";

export function importCsvText(
  text: string,
  importSource: ImportSource = "csv_import",
): ImportResult | { error: string } {
  const { headers, rows } = parseCsv(text);
  if (headers.length === 0) {
    return { error: "CSV が空です" };
  }

  const env = loadImportCsvProfileFromEnv();
  if ("error" in env) return { error: env.error };

  if (env.profile === "standard") {
    const headerError = assertCanonicalHeaders(headers);
    if (headerError) {
      return { error: headerError };
    }
    const canonicalRows = rows.map((row) => rowToCanonical(row));
    return importCanonicalRows(canonicalRows, importSource);
  }

  const { map, missing } = resolveCsvColumnMap(headers, env.profile, env.overrides);
  if (!map) {
    return {
      error: `CSV 列の対応が不足しています: ${missing.join(", ")}（IMPORT_CSV_PROFILE=neppan / IMPORT_CSV_MAP_JSON を確認）`,
    };
  }
  const canonicalRows = rowsToCanonical(rows, map);
  return importCanonicalRows(canonicalRows, importSource);
}
