"use client";

import { CANONICAL_HEADERS } from "@/lib/import/canonical";
import { useCallback, useMemo, useState } from "react";

export type TableRow = Record<(typeof CANONICAL_HEADERS)[number], string>;

const REQUIRED: Set<string> = new Set([
  "external_reservation_id",
  "guest_name",
  "check_in",
  "check_out",
]);

const HEADER_LABELS: Record<string, string> = {
  external_reservation_id: "予約ID",
  guest_name: "宿泊者名",
  check_in: "CI",
  check_out: "CO",
  email: "メール",
  phone: "電話",
  guest_name_kana: "かな",
  guest_count: "人数",
  room: "部屋",
  source: "経路",
  booked_at: "予約日時",
  notes: "メモ",
};

function emptyRow(): TableRow {
  return Object.fromEntries(
    CANONICAL_HEADERS.map((h) => [h, ""]),
  ) as TableRow;
}

type Props = {
  disabled?: boolean;
  onSubmitRows: (rows: TableRow[]) => Promise<void>;
};

export function TableImportGrid({ disabled, onSubmitRows }: Props) {
  const [rows, setRows] = useState<TableRow[]>([emptyRow(), emptyRow()]);
  const [localError, setLocalError] = useState<string | null>(null);

  const nonEmptyCount = useMemo(
    () =>
      rows.filter((r) =>
        CANONICAL_HEADERS.some((h) => r[h].trim() !== ""),
      ).length,
    [rows],
  );

  const updateCell = useCallback(
    (rowIndex: number, key: (typeof CANONICAL_HEADERS)[number], value: string) => {
      setRows((prev) =>
        prev.map((row, i) => (i === rowIndex ? { ...row, [key]: value } : row)),
      );
    },
    [],
  );

  const addRow = () => setRows((prev) => [...prev, emptyRow()]);

  const removeRow = (index: number) => {
    setRows((prev) => (prev.length <= 1 ? prev : prev.filter((_, i) => i !== index)));
  };

  async function submit() {
    setLocalError(null);
    const active = rows.filter((r) =>
      CANONICAL_HEADERS.some((h) => r[h].trim() !== ""),
    );
    if (active.length === 0) {
      setLocalError("1 行以上入力してください。");
      return;
    }
    for (let i = 0; i < active.length; i++) {
      const row = active[i];
      for (const key of REQUIRED) {
        if (!row[key as keyof TableRow]?.trim()) {
          setLocalError(`行 ${i + 1}: ${HEADER_LABELS[key]} は必須です。`);
          return;
        }
      }
      const email = row.email.trim();
      const phone = row.phone.trim();
      if (!email && !phone) {
        setLocalError(`行 ${i + 1}: メールか電話のどちらかが必要です。`);
        return;
      }
    }
    await onSubmitRows(active);
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="overflow-x-auto rounded-lg border border-zinc-200">
        <table className="min-w-full border-collapse text-xs">
          <thead>
            <tr className="bg-zinc-50 text-left text-zinc-600">
              {CANONICAL_HEADERS.map((h) => (
                <th key={h} className="whitespace-nowrap border-b border-zinc-200 px-2 py-2">
                  {HEADER_LABELS[h]}
                  {REQUIRED.has(h) ? " *" : ""}
                </th>
              ))}
              <th className="border-b border-zinc-200 px-2 py-2" aria-label="操作" />
            </tr>
          </thead>
          <tbody>
            {rows.map((row, rowIndex) => (
              <tr key={rowIndex} className="border-b border-zinc-100">
                {CANONICAL_HEADERS.map((h) => (
                  <td key={h} className="p-1">
                    <input
                      className="w-full min-w-[5rem] rounded border border-zinc-200 px-1.5 py-1"
                      value={row[h]}
                      disabled={disabled}
                      onChange={(e) => updateCell(rowIndex, h, e.target.value)}
                    />
                  </td>
                ))}
                <td className="p-1">
                  <button
                    type="button"
                    disabled={disabled || rows.length <= 1}
                    className="text-zinc-500 hover:text-red-600 disabled:opacity-30"
                    onClick={() => removeRow(rowIndex)}
                  >
                    削除
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          disabled={disabled}
          className="rounded-lg border border-zinc-300 px-3 py-1.5 text-sm"
          onClick={addRow}
        >
          行を追加
        </button>
        <button
          type="button"
          disabled={disabled || nonEmptyCount === 0}
          className="rounded-lg bg-zinc-900 px-4 py-2 text-sm text-white disabled:opacity-40"
          onClick={submit}
        >
          表データを取り込む（{nonEmptyCount} 行）
        </button>
      </div>
      {localError && (
        <p className="text-sm text-red-700">{localError}</p>
      )}
    </div>
  );
}