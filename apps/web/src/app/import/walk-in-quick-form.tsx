"use client";

import { useCallback, useMemo, useState } from "react";
import Link from "next/link";

export type WalkInFormState = {
  guestName: string;
  guestNameKana: string;
  phone: string;
  email: string;
  checkIn: string;
  checkOut: string;
  room: string;
  notes: string;
  source: string;
};

const emptyForm: WalkInFormState = {
  guestName: "",
  guestNameKana: "",
  phone: "",
  email: "",
  checkIn: "",
  checkOut: "",
  room: "",
  notes: "",
  source: "ウォークイン",
};

function facilityToday(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Tokyo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

function addDays(iso: string, days: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

type FieldErrors = Partial<Record<keyof WalkInFormState | "contact", string>>;

function validateClient(form: WalkInFormState): FieldErrors {
  const errors: FieldErrors = {};
  if (!form.guestName.trim()) errors.guestName = "宿泊者名を入力してください。";
  if (!form.checkIn.trim()) errors.checkIn = "チェックイン日を入力してください。";
  if (!form.checkOut.trim()) errors.checkOut = "チェックアウト日を入力してください。";
  if (!form.email.trim() && !form.phone.trim()) {
    errors.contact = "メールか電話のどちらかを入力してください。";
  }
  return errors;
}

type Props = {
  disabled?: boolean;
  facilityDateLabel?: string;
  onSubmit: (payload: Record<string, string>) => Promise<{
    ok: boolean;
    fieldErrors?: Record<string, string>;
    unresolvedCount?: number;
  }>;
};

export function WalkInQuickForm({ disabled, onSubmit }: Props) {
  const [form, setForm] = useState<WalkInFormState>(emptyForm);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [banner, setBanner] = useState<{ unresolvedCount: number } | null>(null);
  const [loading, setLoading] = useState(false);
  const [nameWarnings, setNameWarnings] = useState<
    { displayName: string; detail: string }[]
  >([]);

  const today = useMemo(() => facilityToday(), []);
  const tomorrow = useMemo(() => addDays(today, 1), [today]);

  const setTodayStay = useCallback(() => {
    setForm((f) => ({ ...f, checkIn: today, checkOut: tomorrow }));
    setFieldErrors((e) => ({ ...e, checkIn: undefined, checkOut: undefined }));
  }, [today, tomorrow]);

  const refreshNameWarnings = useCallback(async () => {
    if (!form.guestName.trim()) {
      setNameWarnings([]);
      return;
    }
    const q = new URLSearchParams({
      guestName: form.guestName,
      guestNameKana: form.guestNameKana,
      email: form.email,
      phone: form.phone,
    });
    const res = await fetch(`/api/resolution/name-warnings?${q}`);
    const data = (await res.json()) as {
      warnings?: { displayName: string; detail: string }[];
    };
    setNameWarnings(data.warnings ?? []);
  }, [form.guestName, form.guestNameKana, form.email, form.phone]);

  const patch =
    (key: keyof WalkInFormState) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      setForm((f) => ({ ...f, [key]: e.target.value }));
      setFieldErrors((fe) => ({ ...fe, [key]: undefined, contact: undefined }));
    };

  async function submit() {
    const clientErrors = validateClient(form);
    if (Object.keys(clientErrors).length > 0) {
      setFieldErrors(clientErrors);
      return;
    }
    setLoading(true);
    setBanner(null);
    const payload = {
      walkIn: "true",
      guestName: form.guestName.trim(),
      guestNameKana: form.guestNameKana.trim(),
      phone: form.phone.trim(),
      email: form.email.trim(),
      checkIn: form.checkIn.trim(),
      checkOut: form.checkOut.trim(),
      room: form.room.trim(),
      notes: form.notes.trim(),
      source: form.source.trim() || "ウォークイン",
    };
    const res = await onSubmit(payload);
    setLoading(false);
    if (!res.ok) {
      if (res.fieldErrors) {
        const mapped: FieldErrors = {};
        for (const [k, v] of Object.entries(res.fieldErrors)) {
          if (k === "guest_name") mapped.guestName = v;
          else if (k === "check_in") mapped.checkIn = v;
          else if (k === "check_out") mapped.checkOut = v;
          else if (k === "contact") mapped.contact = v;
          else if (k === "phone") mapped.phone = v;
          else if (k === "email") mapped.email = v;
        }
        setFieldErrors(mapped);
      }
      return;
    }
    setForm({ ...emptyForm, checkIn: today, checkOut: tomorrow });
    setFieldErrors({});
    if (res.unresolvedCount != null && res.unresolvedCount > 0) {
      setBanner({ unresolvedCount: res.unresolvedCount });
    }
  }

  const FieldError = ({ name }: { name: keyof FieldErrors }) =>
    fieldErrors[name] ? (
      <p className="mt-0.5 text-xs text-red-700">{fieldErrors[name]}</p>
    ) : null;

  return (
    <section className="rounded-xl border border-zinc-200 bg-white p-5">
      <h2 className="font-medium">ウォークイン・電話（かんたん登録）</h2>
      <p className="mt-1 text-sm text-zinc-600">
        予約 ID は自動発行。日付は施設時間（JST）の今日 ={" "}
        <strong>{today}</strong>。形式 12/2 も可。
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          disabled={disabled}
          className="rounded border border-zinc-300 px-3 py-1 text-sm"
          onClick={setTodayStay}
        >
          今日チェックイン（{today}）
        </button>
        <button
          type="button"
          disabled={disabled}
          className="rounded border border-zinc-300 px-3 py-1 text-sm"
          onClick={() =>
            setForm((f) => ({
              ...f,
              checkIn: tomorrow,
              checkOut: addDays(tomorrow, 1),
            }))
          }
        >
          明日から
        </button>
      </div>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <label className="text-sm sm:col-span-2">
          <span className="text-zinc-600">宿泊者名 *</span>
          <input
            className="mt-1 w-full rounded border border-zinc-300 px-2 py-1.5"
            value={form.guestName}
            disabled={disabled}
            onChange={patch("guestName")}
            onBlur={() => void refreshNameWarnings()}
          />
          <FieldError name="guestName" />
        </label>
        <label className="text-sm sm:col-span-2">
          <span className="text-zinc-600">よみがな（カナ）</span>
          <input
            className="mt-1 w-full rounded border border-zinc-300 px-2 py-1.5"
            placeholder="ヤマダ タロウ"
            value={form.guestNameKana}
            disabled={disabled}
            onChange={patch("guestNameKana")}
            onBlur={() => void refreshNameWarnings()}
          />
        </label>
        {nameWarnings.length > 0 && (
          <ul className="rounded border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-950 sm:col-span-2">
            {nameWarnings.map((w, i) => (
              <li key={i}>
                <strong>{w.displayName}</strong>: {w.detail}
              </li>
            ))}
          </ul>
        )}
        <label className="text-sm">
          <span className="text-zinc-600">電話</span>
          <input
            className="mt-1 w-full rounded border border-zinc-300 px-2 py-1.5"
            value={form.phone}
            disabled={disabled}
            onChange={patch("phone")}
          />
          <FieldError name="phone" />
        </label>
        <label className="text-sm">
          <span className="text-zinc-600">メール</span>
          <input
            className="mt-1 w-full rounded border border-zinc-300 px-2 py-1.5"
            value={form.email}
            disabled={disabled}
            onChange={patch("email")}
          />
          <FieldError name="email" />
        </label>
        {fieldErrors.contact && (
          <p className="text-xs text-red-700 sm:col-span-2">{fieldErrors.contact}</p>
        )}
        <label className="text-sm">
          <span className="text-zinc-600">チェックイン *</span>
          <input
            className="mt-1 w-full rounded border border-zinc-300 px-2 py-1.5"
            placeholder={today}
            value={form.checkIn}
            disabled={disabled}
            onChange={patch("checkIn")}
          />
          <FieldError name="checkIn" />
        </label>
        <label className="text-sm">
          <span className="text-zinc-600">チェックアウト *</span>
          <input
            className="mt-1 w-full rounded border border-zinc-300 px-2 py-1.5"
            placeholder={tomorrow}
            value={form.checkOut}
            disabled={disabled}
            onChange={patch("checkOut")}
          />
          <FieldError name="checkOut" />
        </label>
        <label className="text-sm">
          <span className="text-zinc-600">部屋</span>
          <input
            className="mt-1 w-full rounded border border-zinc-300 px-2 py-1.5"
            value={form.room}
            disabled={disabled}
            onChange={patch("room")}
          />
        </label>
        <label className="text-sm">
          <span className="text-zinc-600">経路</span>
          <input
            className="mt-1 w-full rounded border border-zinc-300 px-2 py-1.5"
            value={form.source}
            disabled={disabled}
            onChange={patch("source")}
          />
        </label>
        <label className="text-sm sm:col-span-2">
          <span className="text-zinc-600">メモ（アレルギー・要望など）</span>
          <textarea
            className="mt-1 w-full rounded border border-zinc-300 px-2 py-1.5"
            rows={2}
            value={form.notes}
            disabled={disabled}
            onChange={patch("notes")}
          />
        </label>
      </div>
      <button
        type="button"
        disabled={disabled || loading}
        className="mt-4 rounded-lg bg-zinc-900 px-4 py-2 text-sm text-white disabled:opacity-40"
        onClick={submit}
      >
        {loading ? "登録中…" : "登録する"}
      </button>
      {banner && (
        <p className="mt-4 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-950">
          未 Resolution の予約が <strong>{banner.unresolvedCount}</strong> 件あります。{" "}
          <Link href="/resolution" className="font-medium underline">
            Guest Resolution を開く
          </Link>
        </p>
      )}
    </section>
  );
}